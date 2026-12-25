"""The team Overall (ADR-0039)."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from nfl_grades.career.team_rating import (
    QB_REPLACEMENT,
    Season,
    qb_change,
    qb_values,
    rate,
)

TEAMS = range(1, 9)
SPECIAL = pd.DataFrame(columns=["week", "team_id", "st_epa"])


def _season(strong: int | None, weeks: int = 7) -> Season:
    """A round robin where ``strong`` moves the ball on everyone."""
    rows = [
        (w, o, d, 65, 0.15 if o == strong else 0.0, 0.50 if o == strong else 0.44)
        for w in range(1, weeks + 1)
        for o in TEAMS
        for d in [(o - 1 + w) % len(TEAMS) + 1]
    ]
    columns = ["week", "offense", "defense", "plays", "epa", "success"]
    return Season(pd.DataFrame(rows, columns=columns), SPECIAL)


def _dropbacks(rows: list[tuple[str, int, int, int, int, float]]) -> pd.DataFrame:
    return pd.DataFrame(rows, columns=["player", "team_id", "season", "week", "n", "epa"])


NONE = _dropbacks([("x", 1, 2025, 1, 1, QB_REPLACEMENT)])


def _rate(this: Season, last: Season, *, week: int = 8) -> pd.DataFrame:
    return rate(this, last, NONE, {}, season=2026, week=week)


def test_last_season_counts_most_before_any_games_and_fades() -> None:
    last, this = _season(strong=1), _season(strong=2)
    start, end = _rate(this, last, week=1), _rate(this, last)
    assert start["points"].idxmax() == 1
    assert end["points"].idxmax() == 2
    assert 0 < end.at[1, "points"] < start.at[1, "points"]


def test_a_strong_season_is_not_carried_over_whole() -> None:
    last = _season(strong=1)
    assert _rate(last, last, week=1).at[1, "points"] < _rate(last, last).at[1, "points"]


def test_games_narrow_the_range() -> None:
    s = _season(strong=1)
    assert (_rate(s, s)["sd"] < _rate(s, s, week=3)["sd"]).all()


def test_only_games_before_the_week_count() -> None:
    s = _season(strong=1)
    later = Season(s.plays.assign(epa=s.plays["epa"].where(s.plays["week"] < 4, 9.0)), SPECIAL)
    pd.testing.assert_frame_equal(_rate(s, s, week=4), _rate(later, s, week=4))


def test_parts_add_up_and_average_zero() -> None:
    r = _rate(_season(strong=1), _season(strong=2))
    assert r["points"].to_numpy() == pytest.approx(
        r[["offense", "defense", "st", "qb"]].sum(axis=1).to_numpy()
    )
    assert float(r["points"].mean()) == pytest.approx(0, abs=1e-9)


def test_qb_value_starts_at_replacement_and_favors_recent_play() -> None:
    v = qb_values(
        _dropbacks(
            [
                ("few", 1, 2026, 1, 5, 5.0),
                ("rising", 2, 2023, 1, 500, -50.0),
                ("rising", 2, 2026, 1, 500, 100.0),
                ("falling", 3, 2023, 1, 500, 100.0),
                ("falling", 3, 2026, 1, 500, -50.0),
            ]
        ),
        season=2026,
        week=2,
    )
    assert v["few"] < 0
    assert v["rising"] > v["falling"]


class TestQuarterbackChange:
    drops = _dropbacks(
        [("star", 1, 2026, w, 35, 9.0) for w in range(1, 11)]
        + [("backup", 1, 2026, 11, 35, -7.0)]
        + [("only", 2, 2026, w, 35, 2.0) for w in range(1, 12)]
    )

    def _change(self, starters: dict[int, str]) -> pd.Series:
        return qb_change(self.drops, starters, season=2026, week=12, plays=1000.0)

    def test_losing_the_starter_costs_the_team(self) -> None:
        assert self._change({1: "backup"})[1] < -0.05

    def test_getting_him_back_restores_it(self) -> None:
        assert self._change({1: "star"})[1] > 0

    def test_the_same_quarterback_all_year_changes_nothing(self) -> None:
        assert self._change({2: "only"})[2] == pytest.approx(0)

    def test_a_debut_counts_as_replacement_level(self) -> None:
        change = self._change({1: "rookie", 2: "rookie"})
        assert (change < 0).all()
        assert change[1] < change[2]


def test_a_team_with_no_known_quarterback_is_not_adjusted() -> None:
    s = _season(strong=None)
    r = rate(s, s, TestQuarterbackChange.drops, {}, season=2026, week=8)
    assert np.allclose(r["qb"], 0)
