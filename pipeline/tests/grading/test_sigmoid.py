"""The grade scale (ADR-0034)."""

from __future__ import annotations

import numpy as np
import pytest

from nfl_grades.grading.sigmoid import to_grade


@pytest.mark.parametrize(("z", "grade"), [(-2, 52), (-1, 62), (0, 75), (1, 86), (2, 93), (3, 97)])
def test_anchor_points(z: float, grade: int) -> None:
    assert round(float(to_grade(z))) == grade


def test_stays_between_40_and_100() -> None:
    grades = to_grade(np.array([-10.0, 10.0]))
    assert 40.0 < grades[0] < 41.0
    assert 99.0 < grades[1] < 100.0


def test_monotonic(rng) -> None:
    grades = to_grade(np.sort(rng.normal(size=50)))
    assert np.all(np.diff(grades) >= 0)
