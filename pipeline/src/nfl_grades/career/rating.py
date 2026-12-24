"""Rating math: several noisy seasons -> one estimate with a range. Pure.

A season grade says how a player played. The Rating says how good he is:
the best guess at his true level given up to four seasons.

Model, per position: true skill has variance ``S`` (in units where the
spread of single-season Composites is 1) and drifts, so skill a year apart
correlates at ``PERSISTENCE``. A season's Composite is skill plus noise of
variance ``(1 - S) / volume``, with ``volume`` 1 for a full season. The
posterior mean is the Rating and the posterior SD its range. Players with
little evidence end up near an average starter, with a wide range.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

SEASONS_USED = 4

# Year-to-year correlation of true skill. 0.80-0.95 predict equally well.
PERSISTENCE = 0.88

# Share of single-season Composite variance that is lasting skill, measured
# from how a player's qualified seasons one to three years apart agree,
# 2016-2025. It is why one great year moves an interior lineman's Rating far
# more than a corner's.
SKILL_SHARE: dict[str, float] = {
    "QB":   0.43,
    "RB":   0.29,
    "WR":   0.65,
    "TE":   0.76,
    "CB":   0.22,
    "S":    0.38,
    "EDGE": 0.67,
    "iDL":  0.85,
    "LB":   0.22,
    "K":    0.17,
    "P":    0.35,
}

_MIN_VOLUME = 0.05


@dataclass(frozen=True)
class SkillEstimate:
    """True skill in SDs above an average starter, with its posterior SD."""

    z: float
    sd: float
    n_seasons: int


def estimate(
    seasons: np.ndarray, composite_z: np.ndarray, volume: np.ndarray, *, as_of: int, position: str
) -> SkillEstimate:
    """Posterior skill as of season ``as_of`` from one player's seasons.

    ``volume`` is how much of a full season each Composite rests on, 0 to 1.
    Seasons outside the window ending at ``as_of`` are ignored.
    """
    seasons = np.asarray(seasons)
    used = (seasons <= as_of) & (seasons > as_of - SEASONS_USED)
    t = seasons[used].astype(float)
    if t.size == 0:
        raise ValueError(f"no seasons in the {SEASONS_USED} ending {as_of}")
    share = SKILL_SHARE[position]
    noise = (1 - share) / np.maximum(np.asarray(volume, dtype=float)[used], _MIN_VOLUME)
    cov = share * PERSISTENCE ** np.abs(t[:, None] - t[None, :]) + np.diag(noise)
    to_now = share * PERSISTENCE ** (as_of - t)
    gain = np.linalg.solve(cov, to_now)
    # Divide by the skill SD so +1 means one SD of true skill at the position.
    return SkillEstimate(
        z=float(gain @ np.asarray(composite_z, dtype=float)[used] / np.sqrt(share)),
        sd=float(np.sqrt(share - gain @ to_now) / np.sqrt(share)),
        n_seasons=int(t.size),
    )


def rate(history: pd.DataFrame, *, as_of: int, position: str) -> pd.DataFrame:
    """Rate every player in ``history`` graded in season ``as_of``.

    ``history`` has one row per graded season at this position: player_id,
    season, composite_z, volume, qualified. A player is rated if he was
    Qualified this season or last; ``ranked`` marks this season's.

    Returns player_id, rating_z, sd, n_seasons, ranked.
    """
    now = history[history["season"] == as_of].set_index("player_id")["qualified"]
    before = history[(history["season"] == as_of - 1) & history["qualified"]]["player_id"]
    rows = []
    for player_id, h in history.groupby("player_id"):
        if player_id not in now.index:
            continue
        ranked = bool(now[player_id])
        if not ranked and player_id not in set(before):
            continue
        e = estimate(
            h["season"].to_numpy(),
            h["composite_z"].to_numpy(),
            h["volume"].to_numpy(),
            as_of=as_of,
            position=position,
        )
        rows.append((player_id, e.z, e.sd, e.n_seasons, ranked))
    return pd.DataFrame(rows, columns=["player_id", "rating_z", "sd", "n_seasons", "ranked"])


__all__ = ["PERSISTENCE", "SEASONS_USED", "SKILL_SHARE", "SkillEstimate", "estimate", "rate"]
