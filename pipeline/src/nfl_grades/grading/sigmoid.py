"""Composite z-score -> grade on a 40-100 scale (ADR-0034).

The same scale serves player grades, team grades and the multi-season
Rating. It is anchored where sports-game ratings have trained people to
look: an average starter is 75, a clear star is in the 90s, and nobody is
perfect. Only the labels changed from the old 0-100 curve; the order of
players is untouched.
"""

from __future__ import annotations

import numpy as np

FLOOR = 40.0  # the curve's lower limit
CEILING = 100.0
SLOPE = 0.85
OFFSET = 0.336  # puts z = 0 at 75


def to_grade(z: np.ndarray | float) -> np.ndarray | float:
    """Map composite z-score(s) to a grade.

        z = -2    -> 52
        z = -1    -> 62
        z =  0    -> 75   average starter
        z = +1    -> 86
        z = +2    -> 93
        z = +3    -> 97
    """
    return FLOOR + (CEILING - FLOOR) / (1.0 + np.exp(-(SLOPE * np.asarray(z) + OFFSET)))
