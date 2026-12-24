"""The multi-season Rating (ADR-0034)."""

from __future__ import annotations

import pandas as pd
import pytest

from nfl_grades.career.rating import estimate, rate
from nfl_grades.career.run import compute


def _est(z: list[float], *, volume: float | list[float] = 1.0, position: str = "WR"):
    seasons = list(range(2026 - len(z), 2026))
    vol = [volume] * len(z) if isinstance(volume, float) else volume
    return estimate(seasons, z, vol, as_of=2025, position=position)


def test_sustained_excellence_beats_one_great_year() -> None:
    assert _est([1.5, 1.5, 1.5]).z > _est([0.0, 0.0, 1.5]).z


def test_recent_seasons_count_more() -> None:
    assert _est([0.0, 1.5]).z > _est([1.5, 0.0]).z


def test_more_evidence_narrows_the_range() -> None:
    assert _est([1.0, 1.0, 1.0]).sd < _est([1.0]).sd < _est([1.0], volume=0.2).sd


def test_little_evidence_stays_near_average() -> None:
    assert 0 < _est([3.0], volume=0.1).z < 0.5 * _est([3.0]).z


def test_steadier_positions_move_more_on_the_same_season() -> None:
    assert _est([2.0], position="iDL").z > _est([2.0], position="CB").z


def test_only_the_last_four_seasons_count() -> None:
    e = estimate([2020, 2025], [3.0, 0.0], [1.0, 1.0], as_of=2025, position="QB")
    assert e.n_seasons == 1
    assert e.z == pytest.approx(0.0)


def _history(rows: list[tuple[int, int, float, float, bool]]) -> pd.DataFrame:
    return pd.DataFrame(
        rows, columns=["player_id", "season", "composite_z", "volume", "qualified"]
    )


def test_who_gets_rated() -> None:
    h = _history(
        [
            (1, 2025, 1.0, 1.0, True),  # starter
            (2, 2024, 1.0, 1.0, True),  # hurt early this year
            (2, 2025, 0.2, 0.2, False),
            (3, 2025, 0.2, 0.2, False),  # never a starter
            (4, 2024, 1.0, 1.0, True),  # didn't play this year
        ]
    )
    rated = rate(h, as_of=2025, position="QB").set_index("player_id")
    assert rated["ranked"].to_dict() == {1: True, 2: False}


def test_an_unfinished_season_is_weaker_evidence() -> None:
    h = _history([(i, 2025, float(i), 1.0, True) for i in range(1, 6)]).assign(position="QB")
    early = compute(h, 2025, 3 / 17).set_index("player_id")
    full = compute(h, 2025, 1.0).set_index("player_id")
    assert early.loc[5, "rating"] < full.loc[5, "rating"]
    width = lambda r: r["rating_high"] - r["rating_low"]  # noqa: E731
    assert width(early.loc[1]) > width(full.loc[1])
