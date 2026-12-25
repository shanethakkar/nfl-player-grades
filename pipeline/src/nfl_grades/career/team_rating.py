"""How good a team is right now, in points against an average team. Pure (ADR-0039).

A season's team grade says what a team did. The team Overall says how good it
is: this season's results, started from last season's and pulled toward
average, plus the difference between the current quarterback and the ones who
produced those results.

Offense and defense are measured on one number per play, expected points added
and success rate on a common scale. Every offense and defense is solved
together, so each accounts for who it faced.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

# Spread of full-season team ratings, which puts the two measures on one scale.
EPA_SD = 0.075
SUCCESS_SD = 0.032

# How much of last season's rating a team starts with, and how many plays
# that start is worth. Special teams is counted in games.
CARRYOVER = 0.50
PRIOR_PLAYS = 400.0
PRIOR_GAMES = 12.0
# Last season's own rating starts from average.
LAST_SEASON_PRIOR_PLAYS = 200.0

# A quarterback's value is his expected points per dropback, counting recent
# ones more and starting from a replacement-level season's worth.
QB_HALF_LIFE_WEEKS = 26.0
QB_PRIOR_DROPBACKS = 150.0
QB_REPLACEMENT = -0.06
WEEKS_PER_SEASON = 17

# Points of margin per unit, from 2017-2022 games. ``home`` is for forecasts.
POINTS = {"offense": 2.6, "defense": 1.85, "st": 1.05, "qb": 30.0, "home": 1.4}

# Variance of one play on the combined scale. Measured from how whole games
# scatter around the ratings, since a game's plays rise and fall together.
PLAY_VARIANCE = 850.0

# Spread of true team strength in points. One of these is +1 on the grade scale.
TEAM_SD = 5.5


@dataclass(frozen=True)
class Season:
    """One season's results, one row per offense, defense and game in ``plays``
    (week, offense, defense, plays, epa, success: per-play averages) and per
    team and game in ``special`` (week, team_id, st_epa)."""

    plays: pd.DataFrame
    special: pd.DataFrame

    def before(self, week: int) -> Season:
        return Season(
            self.plays[self.plays["week"] < week], self.special[self.special["week"] < week]
        )


@dataclass(frozen=True)
class _Fit:
    offense: np.ndarray
    defense: np.ndarray
    st: np.ndarray
    cov: np.ndarray


def _fit(season: Season, teams: list[int], prior: _Fit | None, prior_plays: float) -> _Fit:
    n = len(teams)
    start = np.zeros(2 * n)
    st_start = np.zeros(n)
    if prior is not None:
        start = CARRYOVER * np.concatenate([prior.offense, prior.defense])
        st_start = CARRYOVER * prior.st

    p = season.plays
    ix = {t: i for i, t in enumerate(teams)}
    off = p["offense"].map(ix).to_numpy(dtype=int)
    dfn = p["defense"].map(ix).to_numpy(dtype=int) + n
    w = p["plays"].to_numpy(dtype=float)
    y = p["epa"].to_numpy(dtype=float) / EPA_SD + p["success"].to_numpy(dtype=float) / SUCCESS_SD
    x = np.zeros((len(p), 2 * n))
    x[np.arange(len(p)), off] = 1.0
    x[np.arange(len(p)), dfn] = -1.0
    if len(p):
        y = y - np.average(y, weights=w)
    xtw = x.T * w
    precision = xtw @ x + prior_plays * np.eye(2 * n)
    rating = np.linalg.solve(precision, xtw @ y + prior_plays * start)
    cov = PLAY_VARIANCE * np.linalg.inv(precision)

    games = season.special.astype({"st_epa": float}).groupby("team_id")["st_epa"]
    s = games.agg(["sum", "size"]).reindex(teams).fillna(0.0)
    st = (s["sum"].to_numpy() + PRIOR_GAMES * st_start) / (s["size"].to_numpy() + PRIOR_GAMES)
    return _Fit(rating[:n], rating[n:], st, cov)


def qb_values(dropbacks: pd.DataFrame, *, season: int, week: int) -> pd.Series:
    """Expected points per dropback for every quarterback, as of the start of
    ``week``. ``dropbacks`` has player, team_id, season, week, n, epa (total)."""
    past = _past(dropbacks, season, week)
    age = (season - past["season"]) * WEEKS_PER_SEASON + (week - past["week"])
    decay = 0.5 ** (age / QB_HALF_LIFE_WEEKS)
    epa = (past["epa"] * decay).groupby(past["player"]).sum()
    n = (past["n"] * decay).groupby(past["player"]).sum()
    return (epa + QB_REPLACEMENT * QB_PRIOR_DROPBACKS) / (n + QB_PRIOR_DROPBACKS)


def _past(dropbacks: pd.DataFrame, season: int, week: int) -> pd.DataFrame:
    s, w = dropbacks["season"], dropbacks["week"]
    return dropbacks[(s < season) | ((s == season) & (w < week))]


def qb_change(
    dropbacks: pd.DataFrame, starters: dict[int, str], *, season: int, week: int, plays: float
) -> pd.Series:
    """How much better each team's quarterback is than the ones behind its
    rating, in expected points per dropback. ``starters`` maps team_id to the
    current quarterback; ``plays`` is a team's plays last season."""
    value = qb_values(dropbacks, season=season, week=week)
    past = _past(dropbacks, season, week)
    last_season_share = CARRYOVER * PRIOR_PLAYS / plays
    weight = past["n"] * past["season"].map({season: 1.0, season - 1: last_season_share})
    past = past.assign(weight=weight, value=past["player"].map(value)).dropna(subset=["weight"])
    behind = (past["weight"] * past["value"]).groupby(past["team_id"]).sum() / past.groupby(
        "team_id"
    )["weight"].sum()
    now = pd.Series(
        {t: value.get(qb, QB_REPLACEMENT) for t, qb in starters.items()}, dtype=float
    )
    return (now - behind.reindex(now.index)).fillna(0.0)


def rate(
    this: Season,
    last: Season,
    dropbacks: pd.DataFrame,
    starters: dict[int, str],
    *,
    season: int,
    week: int,
) -> pd.DataFrame:
    """Rate every team going into ``week`` of ``season``.

    Returns, by team_id, ``points`` better than an average team on a neutral
    field, its posterior ``sd``, and the parts it adds up from.
    """
    teams = sorted(set(last.plays["offense"]) | set(this.plays["offense"]))
    before = _fit(last, teams, None, LAST_SEASON_PRIOR_PLAYS)
    now = _fit(this.before(week), teams, before, PRIOR_PLAYS)
    plays = last.plays["plays"].sum() / len(teams)
    qb = qb_change(dropbacks, starters, season=season, week=week, plays=plays).reindex(teams)

    out = pd.DataFrame(
        {
            "offense": POINTS["offense"] * now.offense,
            "defense": POINTS["defense"] * now.defense,
            "st": POINTS["st"] * now.st,
            "qb": POINTS["qb"] * qb.fillna(0.0).to_numpy(),
        },
        index=pd.Index(teams, name="team_id"),
    )
    out = out - out.mean()
    n = len(teams)
    side = np.hstack([POINTS["offense"] * np.eye(n), POINTS["defense"] * np.eye(n)])
    out["sd"] = np.sqrt(np.diag(side @ now.cov @ side.T))
    out.insert(0, "points", out[["offense", "defense", "st", "qb"]].sum(axis=1))
    return out


__all__ = ["POINTS", "TEAM_SD", "Season", "qb_change", "qb_values", "rate"]
