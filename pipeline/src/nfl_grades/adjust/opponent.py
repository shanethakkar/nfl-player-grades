"""Opponent adjustment for per-play Components (ADR-0033). Pure math.

A play against a good defense is worth more than the same play against a
bad one. Each play's value is reduced by what its defense allows above
league average, estimated from that defense's plays against every *other*
offense and shrunk toward league average:

    allowance(D, O) = sum(v - league mean over D's plays not against O)
                      / (their count + K)

Leaving the player's own offense out keeps a great season from raising the
bar it is measured against.
"""

from __future__ import annotations

import pandas as pd

# Pseudo-plays of league-average defense. About six games of dropbacks, so
# the adjustment stays small in a season's first weeks.
OPPONENT_SHRINKAGE_K = 200.0


def adjust(plays: pd.DataFrame, k: float = OPPONENT_SHRINKAGE_K) -> pd.Series:
    """Opponent-adjusted value of every play, aligned with ``plays``.

    ``plays`` has columns ``posteam``, ``defteam`` and ``value`` and holds
    every league play of the kind being adjusted, not only one player's.
    """
    value = plays["value"].astype(float)
    excess = value - value.mean()
    keys = [plays["defteam"], plays["posteam"]]
    vs_all = excess.groupby(plays["defteam"]).transform("sum")
    n_all = excess.groupby(plays["defteam"]).transform("count")
    vs_own = excess.groupby(keys).transform("sum")
    n_own = excess.groupby(keys).transform("count")
    return value - (vs_all - vs_own) / (n_all - n_own + k)


__all__ = ["OPPONENT_SHRINKAGE_K", "adjust"]
