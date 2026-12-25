"""How a team's offense, defense and special teams actually did (ADR-0038).

Offense and defense are measured two ways on every run and pass: expected
points added per play, and success rate (the share of plays that gained
expected points). Every offense and defense is rated together, so each one's
rating accounts for who it faced.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Connection

# Average plays added to every rating. It keeps the first weeks of a season
# sane, when teams share few opponents, and barely moves a full one.
PRIOR_PLAYS = 200.0

_MATCHUPS_SQL = text("""
    SELECT o.team_id AS offense, d.team_id AS defense, COUNT(*) AS plays,
           AVG(epa)::float AS epa, AVG(success::int)::float AS success
    FROM plays
    JOIN team_aliases o ON o.alias = posteam
    JOIN team_aliases d ON d.alias = defteam
    WHERE season = :season
      AND season_type = 'REG'
      AND play_type IN ('pass', 'run')
      AND down IS NOT NULL
      AND epa IS NOT NULL
    GROUP BY 1, 2
""")

_SPECIAL_TEAMS_SQL = text("""
    WITH kicks AS (
        SELECT game_id, o.team_id AS offense, d.team_id AS defense, epa
        FROM plays
        JOIN team_aliases o ON o.alias = posteam
        JOIN team_aliases d ON d.alias = defteam
        WHERE season = :season
          AND season_type = 'REG'
          AND play_type IN ('kickoff', 'punt', 'field_goal', 'extra_point')
          AND epa IS NOT NULL
    ), sides AS (
        SELECT game_id, offense AS team_id, epa FROM kicks
        UNION ALL
        SELECT game_id, defense, -epa FROM kicks
    )
    SELECT team_id, (SUM(epa) / COUNT(DISTINCT game_id))::float AS st_epa
    FROM sides GROUP BY team_id
""")


def adjust(matchups: pd.DataFrame, metric: str) -> pd.DataFrame:
    """Rate every offense and defense on ``metric``, a per-play average.

    ``matchups`` has offense, defense, plays and the metric. Returns
    ``offense_<metric>`` and ``defense_<metric>`` indexed by team_id, per play
    above average. Higher is better for both.
    """
    teams = np.sort(pd.unique(matchups[["offense", "defense"]].to_numpy().ravel()))
    n = len(teams)
    off = np.searchsorted(teams, matchups["offense"].to_numpy())
    dfn = np.searchsorted(teams, matchups["defense"].to_numpy()) + n
    plays = matchups["plays"].to_numpy(dtype=float)
    above = matchups[metric].to_numpy(dtype=float)
    above = above - np.average(above, weights=plays)

    # Ridge regression of the metric on offense minus defense, weighted by plays.
    x = np.zeros((len(matchups), 2 * n))
    rows = np.arange(len(matchups))
    x[rows, off] = 1.0
    x[rows, dfn] = -1.0
    xtw = x.T * plays
    rating = np.linalg.solve(xtw @ x + PRIOR_PLAYS * np.eye(2 * n), xtw @ above)
    return pd.DataFrame(
        {f"offense_{metric}": rating[:n], f"defense_{metric}": rating[n:]},
        index=pd.Index(teams, name="team_id"),
    )


def load(conn: Connection, season: int) -> pd.DataFrame:
    """Results by team_id: offense and defense ``_epa`` and ``_success``, and
    ``st_epa``. Empty before a season's first game."""
    matchups = pd.DataFrame(conn.execute(_MATCHUPS_SQL, {"season": season}).mappings())
    if matchups.empty:
        return pd.DataFrame()
    special = pd.DataFrame(conn.execute(_SPECIAL_TEAMS_SQL, {"season": season}).mappings())
    return (
        adjust(matchups, "epa")
        .join(adjust(matchups, "success"))
        .join(special.set_index("team_id"))
    )


__all__ = ["PRIOR_PLAYS", "adjust", "load"]
