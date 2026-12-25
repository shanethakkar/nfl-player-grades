"""How a team's offense and defense actually did, adjusted for opponents (ADR-0037).

Every offense and defense gets a rating in expected points per play, solved
together so that each one's rating accounts for who it faced.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Connection

from nfl_grades.grading.filters import GARBAGE_TIME_SQL

# Average plays added to every rating. It keeps the first weeks of a season
# sane, when teams share few opponents, and barely moves a full one.
PRIOR_PLAYS = 200.0

_MATCHUPS_SQL = text(f"""
    SELECT o.team_id AS offense, d.team_id AS defense,
           COUNT(*) AS plays, AVG(epa)::float AS epa
    FROM plays
    JOIN team_aliases o ON o.alias = posteam
    JOIN team_aliases d ON d.alias = defteam
    WHERE season = :season
      AND season_type = 'REG'
      AND play_type IN ('pass', 'run')
      AND down IS NOT NULL
      AND epa IS NOT NULL
      AND NOT {GARBAGE_TIME_SQL}
    GROUP BY 1, 2
""")


def adjusted_epa(matchups: pd.DataFrame) -> pd.DataFrame:
    """Rate every offense and defense from offense, defense, plays, epa rows.

    Returns ``offense_epa`` and ``defense_epa`` indexed by team_id, in points
    per play above average. Higher is better for both.
    """
    teams = np.sort(pd.unique(matchups[["offense", "defense"]].to_numpy().ravel()))
    n = len(teams)
    off = np.searchsorted(teams, matchups["offense"].to_numpy())
    dfn = np.searchsorted(teams, matchups["defense"].to_numpy()) + n
    plays = matchups["plays"].to_numpy(dtype=float)
    above = matchups["epa"].to_numpy(dtype=float)
    above = above - np.average(above, weights=plays)

    # Ridge regression of epa on offense minus defense, weighted by plays.
    x = np.zeros((len(matchups), 2 * n))
    rows = np.arange(len(matchups))
    x[rows, off] = 1.0
    x[rows, dfn] = -1.0
    xtw = x.T * plays
    rating = np.linalg.solve(xtw @ x + PRIOR_PLAYS * np.eye(2 * n), xtw @ above)
    return pd.DataFrame(
        {"offense_epa": rating[:n], "defense_epa": rating[n:]},
        index=pd.Index(teams, name="team_id"),
    )


def load(conn: Connection, season: int) -> pd.DataFrame:
    """Adjusted results for every team that has run a play this season."""
    matchups = pd.DataFrame(conn.execute(_MATCHUPS_SQL, {"season": season}).mappings())
    if matchups.empty:
        return pd.DataFrame(columns=["offense_epa", "defense_epa"], dtype=float)
    return adjusted_epa(matchups)


__all__ = ["PRIOR_PLAYS", "adjusted_epa", "load"]
