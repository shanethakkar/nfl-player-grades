"""Opponent adjustment (ADR-0033)."""

from __future__ import annotations

import pandas as pd
import pytest

from nfl_grades.adjust.opponent import adjust


def _plays(rows: list[tuple[str, str, float, int]]) -> pd.DataFrame:
    """(offense, defense, value, count) -> one row per play."""
    return pd.DataFrame(
        [(o, d, v) for o, d, v, n in rows for _ in range(n)],
        columns=["posteam", "defteam", "value"],
    )


def test_same_play_is_worth_more_against_a_stingier_defense() -> None:
    plays = _plays(
        [
            ("A", "STINGY", 0.0, 300),
            ("A", "SOFT", 0.0, 300),
            ("B", "STINGY", -0.3, 300),
            ("B", "SOFT", 0.3, 300),
        ]
    )
    adj = plays.assign(adj=adjust(plays)).groupby(["posteam", "defteam"])["adj"].mean()
    assert adj["A", "STINGY"] > 0 > adj["A", "SOFT"]
    assert adj["A", "STINGY"] == pytest.approx(0.3 * 300 / 500)


def test_own_production_does_not_change_the_bar() -> None:
    """A defense that is average against everyone else gives no adjustment
    to the one offense that torched it."""
    others = [("B", "D", 0.0, 200), ("C", "D", 0.0, 200)]
    balance = [("B", "E", 0.0, 200), ("A", "E", -1.0, 100)]
    plays = _plays([("A", "D", 1.0, 100), *others, *balance])
    vs_d = (plays["posteam"] == "A") & (plays["defteam"] == "D")
    assert adjust(plays)[vs_d].to_numpy() == pytest.approx(1.0)


def test_a_few_plays_barely_adjust() -> None:
    plays = _plays([("B", "D", 1.0, 5), ("A", "D", 0.0, 5), ("A", "E", -1.0, 5)])
    a_vs_d = (plays["posteam"] == "A") & (plays["defteam"] == "D")
    assert abs(adjust(plays)[a_vs_d]).max() < 0.03
