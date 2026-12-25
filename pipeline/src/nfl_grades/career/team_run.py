"""Compute and store every team's Overall for one season (ADR-0039)."""

from __future__ import annotations

import logging
from dataclasses import dataclass

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Connection

from nfl_grades.career import team_rating
from nfl_grades.db import pipeline_run, transaction
from nfl_grades.grading import progress, sigmoid

logger = logging.getLogger(__name__)

# Seasons of dropbacks behind a quarterback's value.
QB_SEASONS = 5


@dataclass(frozen=True)
class RunResult:
    season: int
    ratings_written: int


_PLAYS_SQL = text("""
    SELECT season, week, o.team_id AS offense, d.team_id AS defense, COUNT(*) AS plays,
           AVG(epa)::float AS epa, AVG(success::int)::float AS success
    FROM plays
    JOIN team_aliases o ON o.alias = posteam
    JOIN team_aliases d ON d.alias = defteam
    WHERE season BETWEEN :season - 1 AND :season
      AND season_type = 'REG'
      AND play_type IN ('pass', 'run')
      AND down IS NOT NULL
      AND epa IS NOT NULL
    GROUP BY 1, 2, 3, 4
""")

_SPECIAL_SQL = text("""
    WITH kicks AS (
        SELECT season, week, o.team_id AS offense, d.team_id AS defense, epa
        FROM plays
        JOIN team_aliases o ON o.alias = posteam
        JOIN team_aliases d ON d.alias = defteam
        WHERE season BETWEEN :season - 1 AND :season
          AND season_type = 'REG'
          AND play_type IN ('kickoff', 'punt', 'field_goal', 'extra_point')
          AND epa IS NOT NULL
    )
    SELECT season, week, team_id, SUM(epa)::float AS st_epa
    FROM (
        SELECT season, week, offense AS team_id, epa FROM kicks
        UNION ALL
        SELECT season, week, defense, -epa FROM kicks
    ) sides
    GROUP BY 1, 2, 3
""")

_DROPBACKS_SQL = text("""
    SELECT season, week, team_id, COALESCE(passer_player_id, rusher_player_id) AS player,
           COUNT(*) AS n, SUM(epa)::float AS epa
    FROM plays
    JOIN team_aliases ON alias = posteam
    WHERE season BETWEEN :season - :seasons + 1 AND :season
      AND season_type = 'REG'
      AND qb_dropback
      AND down IS NOT NULL
      AND epa IS NOT NULL
      AND COALESCE(passer_player_id, rusher_player_id) IS NOT NULL
    GROUP BY 1, 2, 3, 4
""")

# Week 99 is the latest depth chart: today's during a season, the last one after it.
_STARTERS_SQL = text("""
    SELECT DISTINCT ON (team_id) team_id, player_id, gsis_id
    FROM depth_charts
    JOIN players USING (player_id)
    WHERE season = :season AND week = 99 AND depth_charts.position = 'QB' AND gsis_id IS NOT NULL
    ORDER BY team_id, depth_order
""")

_INSERT_SQL = text("""
    INSERT INTO team_ratings
        (team_id, season, rating, rating_low, rating_high, points, offense_points,
         defense_points, st_points, quarterback_points, quarterback_id, through_week)
    VALUES
        (:team_id, :season, :rating, :rating_low, :rating_high, :points, :offense_points,
         :defense_points, :st_points, :quarterback_points, :quarterback_id, :through_week)
""")


def _frame(conn: Connection, sql: object, **params: int) -> pd.DataFrame:
    return pd.DataFrame(conn.execute(sql, params).mappings())  # type: ignore[call-overload]


def run(season: int, *, conn: Connection | None = None) -> RunResult:
    """Rate every team from the plays through the last week ingested. Idempotent."""
    with pipeline_run("rate:team", season=season) as handle:
        with transaction(conn) as conn:
            plays = _frame(conn, _PLAYS_SQL, season=season)
            special = _frame(conn, _SPECIAL_SQL, season=season)
            if plays.empty or set(plays["season"]) != {season - 1, season}:
                raise ValueError(f"team Overall {season} needs plays from {season - 1} and {season}")
            this, last = (
                team_rating.Season(plays[plays["season"] == s], special[special["season"] == s])
                for s in (season, season - 1)
            )
            starters = _frame(conn, _STARTERS_SQL, season=season).set_index("team_id")
            absent = set(this.plays["offense"]) - set(starters.index)
            if absent:
                logger.warning(
                    "team Overall %d: no quarterback on the depth chart for team_ids %s, "
                    "so no quarterback adjustment",
                    season, sorted(absent),
                )

            rated = team_rating.rate(
                this,
                last,
                _frame(conn, _DROPBACKS_SQL, season=season, seasons=QB_SEASONS),
                starters["gsis_id"].to_dict(),
                season=season,
                week=int(this.plays["week"].max()) + 1,
            )
            through_week = progress.load(conn, season).through_week
            scale = team_rating.TEAM_SD
            rows = [
                {
                    "team_id": int(t.Index),
                    "season": season,
                    "rating": float(sigmoid.to_grade(t.points / scale)),
                    "rating_low": float(sigmoid.to_grade((t.points - t.sd) / scale)),
                    "rating_high": float(sigmoid.to_grade((t.points + t.sd) / scale)),
                    "points": float(t.points),
                    "offense_points": float(t.offense),
                    "defense_points": float(t.defense),
                    "st_points": float(t.st),
                    "quarterback_points": float(t.qb),
                    "quarterback_id": (
                        int(starters.at[t.Index, "player_id"]) if t.Index in starters.index else None
                    ),
                    "through_week": through_week,
                }
                for t in rated.itertuples()
            ]
            conn.execute(text("DELETE FROM team_ratings WHERE season = :season"), {"season": season})
            conn.execute(_INSERT_SQL, rows)
        handle.rows_written = len(rows)
    return RunResult(season=season, ratings_written=len(rows))


__all__ = ["RunResult", "run"]
