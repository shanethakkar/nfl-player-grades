"""Coverage cost shared by the CB, S and LB Formulas (ADR-0035). Pure math."""

from __future__ import annotations

import pandas as pd

# The standard adjusted-yards weights (as in adjusted yards per attempt),
# seen from the defense's side.
TD_YARDS = 20.0
INT_YARDS = 45.0


def adjusted_yards_per_snap(
    *, yards: pd.Series, tds: pd.Series, ints: pd.Series, snaps: pd.Series
) -> pd.Series:
    """Yards allowed in coverage, plus 20 per touchdown and minus 45 per
    interception, per defensive snap. Lower is better.

    Dividing by snaps rather than targets credits a defender quarterbacks
    stay away from, and is far steadier than passer rating allowed.
    """
    cost = yards.astype(float) + TD_YARDS * tds.astype(float) - INT_YARDS * ints.astype(float)
    return cost / snaps.astype(float).where(snaps > 0)


__all__ = ["INT_YARDS", "TD_YARDS", "adjusted_yards_per_snap"]
