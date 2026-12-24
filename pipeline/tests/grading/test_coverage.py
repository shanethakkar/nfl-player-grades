"""Coverage cost and the edge/linebacker split (ADR-0032, ADR-0035)."""

from __future__ import annotations

import pandas as pd
import pytest
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from nfl_grades.db import get_engine
from nfl_grades.grading.coverage import adjusted_yards_per_snap
from nfl_grades.grading.filters import lb_is_edge_sql


def _s(*values: float) -> pd.Series:
    return pd.Series(values, dtype=float)


def test_touchdowns_cost_and_interceptions_pay() -> None:
    out = adjusted_yards_per_snap(
        yards=_s(500, 500, 500), tds=_s(0, 5, 0), ints=_s(0, 0, 4), snaps=_s(1000, 1000, 1000)
    )
    assert out.tolist() == pytest.approx([0.5, 0.6, 0.32])


def test_not_being_thrown_at_is_rewarded() -> None:
    """Same yards per target, half the targets: half the cost."""
    out = adjusted_yards_per_snap(
        yards=_s(400, 200), tds=_s(0, 0), ints=_s(0, 0), snaps=_s(1000, 1000)
    )
    assert out[1] == pytest.approx(out[0] / 2)


def test_no_snaps_is_missing_not_infinite() -> None:
    out = adjusted_yards_per_snap(yards=_s(10), tds=_s(0), ints=_s(0), snaps=_s(0))
    assert out.isna().all()


@pytest.mark.parametrize(
    ("target_rate", "pff", "is_edge"),
    [
        (0.010, "ED", True),  # stand-up rusher, whatever his pressure count
        (0.060, "ED", False),  # drops into coverage like a linebacker
        (0.030, "LB", False),  # run-first linebacker
        (0.010, None, True),  # rookie who never covers
        (0.032, None, False),  # rookie, unclear: stays where he's listed
    ],
)
def test_linebackers_who_are_edge_rushers(target_rate: float, pff: str | None, is_edge: bool):
    try:
        conn = get_engine().connect()
    except OperationalError as exc:
        pytest.skip(f"no database: {exc}")
    with conn:
        sql = f"SELECT {lb_is_edge_sql(':rate', 'CAST(:pff AS TEXT)')}"
        assert conn.execute(text(sql), {"rate": target_rate, "pff": pff}).scalar() is is_edge
