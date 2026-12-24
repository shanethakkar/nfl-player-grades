"""Tests for the weighted-composite combiner."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from nfl_grades.grading.composite import combine


class TestCombine:
    def test_normalized_weighted_sum(self) -> None:
        df = pd.DataFrame(
            {
                "a": [1.0, 0.0, -1.0],
                "b": [0.0, 2.0, -2.0],
            }
        )
        # weights [1, 1] -> average.
        out = combine(df, {"a": 1.0, "b": 1.0})
        assert out.iloc[0] == pytest.approx(0.5)
        assert out.iloc[1] == pytest.approx(1.0)
        assert out.iloc[2] == pytest.approx(-1.5)

    def test_weights_are_renormalized(self) -> None:
        df = pd.DataFrame({"a": [1.0], "b": [3.0]})
        # 0.25/0.75 -> same ratios as 1/3.
        out_a = combine(df, {"a": 0.25, "b": 0.75})
        out_b = combine(df, {"a": 1.0, "b": 3.0})
        assert out_a.iloc[0] == pytest.approx(out_b.iloc[0])

    def test_nan_component_renormalizes_over_present_components(self) -> None:
        # ADR-0028: a missing Component drops out and the remaining weights
        # are renormalized, rather than zero-filling or propagating NaN.
        df = pd.DataFrame(
            {
                "a": [1.0, 2.0],
                "b": [float("nan"), 4.0],
            }
        )
        out = combine(df, {"a": 0.5, "b": 0.5})
        assert out.iloc[0] == pytest.approx(1.0)
        assert out.iloc[1] == pytest.approx(3.0)

    def test_all_components_nan_gives_nan(self) -> None:
        df = pd.DataFrame({"a": [float("nan")], "b": [float("nan")]})
        out = combine(df, {"a": 0.5, "b": 0.5})
        assert np.isnan(out.iloc[0])

    def test_missing_column_raises(self) -> None:
        df = pd.DataFrame({"a": [1.0]})
        with pytest.raises(KeyError):
            combine(df, {"a": 0.5, "b": 0.5})

    def test_zero_weight_total_raises(self) -> None:
        df = pd.DataFrame({"a": [1.0]})
        with pytest.raises(ValueError):
            combine(df, {"a": 0.0})

    def test_equal_components_give_the_same_composite(self) -> None:
        """A QB at z=+1 on all three Components has composite_z = 1.0."""
        df = pd.DataFrame(
            {
                "qb_epa_per_play": [1.0],
                "qb_cpoe": [1.0],
                "qb_success_rate": [1.0],
            }
        )
        out = combine(df, {"qb_epa_per_play": 0.50, "qb_cpoe": 0.25, "qb_success_rate": 0.25})
        assert out.iloc[0] == pytest.approx(1.0)

    def test_signed_weights_normalize_by_magnitude(self) -> None:
        """ADR-0014: RB v1 has a negative weight on fumble rate. A player
        at z=+1 on every component (including fumble rate) should have
        composite_z = (sum of signed weights) / (sum of magnitudes), NOT
        1.0 (that would be what happens if the combiner normalized by
        signed total)."""
        df = pd.DataFrame({"good": [1.0], "bad": [1.0]})
        # Signed weights: +0.8 good, -0.2 bad. Magnitudes sum to 1.0.
        # Expected composite = 0.8*1 + (-0.2)*1 = 0.6.
        out = combine(df, {"good": 0.8, "bad": -0.2})
        assert out.iloc[0] == pytest.approx(0.6)

    def test_signed_weights_negative_component_penalizes(self) -> None:
        """A 'bad' component (negative weight) with a positive z-score
        should pull the composite down relative to a player with the
        same 'good' z-score but a lower 'bad' z-score."""
        df = pd.DataFrame(
            {
                "good": [1.0, 1.0],
                "bad": [2.0, 0.0],  # first player has more "bad"
            }
        )
        out = combine(df, {"good": 0.8, "bad": -0.2})
        # Player with higher bad z should grade lower.
        assert out.iloc[0] < out.iloc[1]

    def test_blocking_tight_ends_are_not_judged_on_earning_targets(self) -> None:
        from nfl_grades.grading.weights import (
            TE_COMPONENT_TARGET_EARN_RATE,
            TE_V1_BLOCKING_WEIGHTS,
            TE_V1_WEIGHTS,
        )

        assert set(TE_V1_WEIGHTS) - set(TE_V1_BLOCKING_WEIGHTS) == {TE_COMPONENT_TARGET_EARN_RATE}
