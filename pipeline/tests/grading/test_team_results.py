"""Tests for opponent-adjusted team results (ADR-0037)."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from nfl_grades.grading.team_results import adjusted_epa


def _matchups(rows: list[tuple[int, int, int, float]]) -> pd.DataFrame:
    return pd.DataFrame(rows, columns=["offense", "defense", "plays", "epa"])


class TestAdjustedEpa:
    def test_recovers_known_ratings(self) -> None:
        rng = np.random.default_rng(0)
        off, dfn = rng.normal(0, 0.1, 12), rng.normal(0, 0.1, 12)
        rows = [(i, j, 50_000, off[i] - dfn[j]) for i in range(12) for j in range(12) if i != j]
        got = adjusted_epa(_matchups(rows))
        assert got["offense_epa"].to_numpy() == pytest.approx(off - off.mean(), abs=2e-3)
        assert got["defense_epa"].to_numpy() == pytest.approx(dfn - dfn.mean(), abs=2e-3)

    def test_same_output_against_better_defenses_rates_higher(self) -> None:
        # 3 stops everyone and 4 stops no one. 1 only faced 3, and 2 only faced 4.
        rows = [
            (1, 3, 600, 0.0),
            (2, 4, 600, 0.0),
            (5, 3, 600, -0.3),
            (5, 4, 600, 0.3),
            (6, 3, 600, -0.3),
            (6, 4, 600, 0.3),
        ]
        got = adjusted_epa(_matchups(rows))["offense_epa"]
        assert got[1] > got[2]

    def test_one_week_splits_credit_between_offense_and_defense(self) -> None:
        got = adjusted_epa(_matchups([(1, 2, 60, 0.3), (2, 1, 60, -0.3)]))
        assert got.loc[1, "offense_epa"] == pytest.approx(-got.loc[2, "defense_epa"])
        assert 0 < got.loc[1, "offense_epa"] < 0.15
