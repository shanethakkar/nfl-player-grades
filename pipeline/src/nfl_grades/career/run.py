"""Compute and store the multi-season Rating for one season (ADR-0034)."""

from __future__ import annotations

from dataclasses import dataclass

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Connection

from nfl_grades.career import rating
from nfl_grades.db import pipeline_run, transaction
from nfl_grades.grading import progress, sigmoid


@dataclass(frozen=True)
class RunResult:
    season: int
    ratings_written: int


_HISTORY_SQL = text("""
    SELECT player_id, season, position, composite_z, confidence AS volume, qualified
    FROM season_grades
    WHERE season BETWEEN :first AND :season
      AND position = ANY(:positions)
""")

_INSERT_SQL = text("""
    INSERT INTO player_ratings
        (player_id, season, position, rating, rating_low, rating_high, rating_z,
         percentile, n_seasons, ranked, through_week)
    VALUES
        (:player_id, :season, :position, :rating, :rating_low, :rating_high, :rating_z,
         :percentile, :n_seasons, :ranked, :through_week)
""")


def compute(history: pd.DataFrame, season: int, season_fraction: float) -> pd.DataFrame:
    """Ratings for every position in ``history``.

    Confidence is relative to the season so far, so an in-season grade is
    discounted by ``season_fraction``: three full games are not a season.
    """
    history = history.assign(
        volume=history["volume"].where(
            history["season"] < season, history["volume"] * season_fraction
        )
    )
    out = []
    for position, h in history.groupby("position"):
        r = rating.rate(h, as_of=season, position=str(position))
        cohort = r.loc[r["ranked"], "rating_z"]
        out.append(
            r.assign(
                position=position,
                rating=sigmoid.to_grade(r["rating_z"]),
                rating_low=sigmoid.to_grade(r["rating_z"] - r["sd"]),
                rating_high=sigmoid.to_grade(r["rating_z"] + r["sd"]),
                percentile=[100.0 * (cohort <= z).mean() for z in r["rating_z"]],
            )
        )
    return pd.concat(out, ignore_index=True)


def run(season: int, *, conn: Connection | None = None) -> RunResult:
    """Rate every player for ``season`` from grades already written."""
    with pipeline_run("rate", season=season) as handle:
        with transaction(conn) as conn:
            prog = progress.load(conn, season)
            history = pd.DataFrame(
                conn.execute(
                    _HISTORY_SQL,
                    {
                        "first": season - rating.SEASONS_USED + 1,
                        "season": season,
                        "positions": list(rating.SKILL_SHARE),
                    },
                ).mappings()
            )
            if history.empty or not (history["season"] == season).any():
                raise ValueError(f"no season_grades for {season}; run `nflgrades grade` first")
            rated = compute(history, season, prog.fraction)
            rows = [
                {
                    "player_id": int(r.player_id),
                    "season": season,
                    "position": r.position,
                    "rating": float(r.rating),
                    "rating_low": float(r.rating_low),
                    "rating_high": float(r.rating_high),
                    "rating_z": float(r.rating_z),
                    "percentile": float(r.percentile),
                    "n_seasons": int(r.n_seasons),
                    "ranked": bool(r.ranked),
                    "through_week": prog.through_week,
                }
                for r in rated.itertuples()
            ]
            conn.execute(
                text("DELETE FROM player_ratings WHERE season = :season"), {"season": season}
            )
            conn.execute(_INSERT_SQL, rows)
        handle.rows_written = len(rows)
    return RunResult(season=season, ratings_written=len(rows))


__all__ = ["RunResult", "compute", "run"]
