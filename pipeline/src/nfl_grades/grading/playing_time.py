"""Share of his defense's snaps a player was on the field for (ADR-0036)."""

from __future__ import annotations

import pandas as pd


def snap_share(snaps: pd.Series, team_snaps: pd.Series) -> pd.Series:
    """Snaps played over team snaps in the games he played, at most 1.

    Coaches see assignments and coverage the box score can't, and playing
    every down is how that shows up in public data.
    """
    team = team_snaps.astype(float)
    return (snaps.astype(float) / team.where(team > 0)).clip(upper=1.0)


__all__ = ["snap_share"]
