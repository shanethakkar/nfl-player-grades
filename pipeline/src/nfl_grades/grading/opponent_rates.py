"""Read plays, adjust them for opponent, average them per player (ADR-0033).

Graders call :func:`add_adjusted` after their own extract: it adds an
``<column>_adj`` beside each per-play rate. Scoring uses the adjusted rate;
the plain rate is still what ``stat_components.raw_value`` stores and the
site shows.
"""

from __future__ import annotations

from collections.abc import Mapping

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Connection

from nfl_grades.adjust import opponent

ADJ_SUFFIX = "_adj"


def add_adjusted(
    conn: Connection,
    features: pd.DataFrame,
    season: int,
    *,
    source: str,
    values: Mapping[str, str],
    week_parity: int | None = None,
) -> pd.DataFrame:
    """Add ``<column>_adj`` for each ``column`` in ``values``.

    Args:
        features: grader features with a ``gsis_id`` column.
        source: a SQL SELECT over ``plays`` (binds ``:season``) returning
            gsis_id, posteam, defteam, week and every value column.
        values: feature column -> value column in ``source``. Plays where
            the value is null don't count toward that rate.
        week_parity: average only odd or even weeks (evaluation harness).
            Opponents are always judged on the whole season.
    """
    plays = pd.DataFrame(conn.execute(text(source), {"season": season}).mappings())
    out = features.copy()
    for column, value_col in values.items():
        rows = plays[plays[value_col].notna()].rename(columns={value_col: "value"})
        adjusted = rows.assign(adjusted=opponent.adjust(rows))
        if week_parity is not None:
            adjusted = adjusted[adjusted["week"] % 2 == week_parity]
        rate = adjusted.groupby("gsis_id")["adjusted"].mean()
        out[column + ADJ_SUFFIX] = out["gsis_id"].map(rate).astype(float)
    return out


def display_column(scoring_column: str) -> str:
    """The unadjusted column shown for a Component scored on ``_adj``."""
    return scoring_column.removesuffix(ADJ_SUFFIX)


__all__ = ["ADJ_SUFFIX", "add_adjusted", "display_column"]
