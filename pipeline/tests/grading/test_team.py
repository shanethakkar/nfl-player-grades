"""Tests for team grades (ADR-0038): graded on results, with player grades by
position beside them."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from nfl_grades.grading.team import aggregate_per_position, compute_grades
from nfl_grades.grading.weights import TEAM_V3_PHASE_WEIGHTS

RESULTS = ["offense_epa", "offense_success", "defense_epa", "defense_success", "st_epa"]


def _results(seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    return pd.DataFrame(
        {name: rng.normal(size=32) for name in RESULTS},
        index=pd.Index(range(1, 33), name="team_id"),
    )


def _z(s: pd.Series) -> pd.Series:
    return (s - s.mean()) / s.std(ddof=1)


class TestComputeGrades:
    def test_epa_and_success_count_equally(self) -> None:
        results = _results()
        grades = compute_grades(results).set_index("team_id")
        for phase in ("offense", "defense"):
            expected = _z(_z(results[f"{phase}_epa"]) + _z(results[f"{phase}_success"]))
            assert grades[f"{phase}_z"].to_numpy() == pytest.approx(expected.to_numpy())

    def test_overall_weighs_the_three_phases(self) -> None:
        grades = compute_grades(_results())
        expected = _z(sum(grades[f"{p}_z"] * w for p, w in TEAM_V3_PHASE_WEIGHTS.items()))
        assert grades["overall_z"].to_numpy() == pytest.approx(expected.to_numpy())

    def test_an_average_team_and_a_better_one(self) -> None:
        results = _results() * 0.0
        results.loc[1] = 1.0
        grades = compute_grades(results).set_index("team_id")
        assert (grades.loc[1, "overall_grade"] > grades["overall_grade"].drop(1)).all()
        assert grades["overall_grade"].between(40, 100).all()


class TestAggregatePerPosition:
    def test_players_are_weighted_by_snaps_for_that_team(self) -> None:
        players = pd.DataFrame(
            {
                "team_id": [7, 7, 8],
                "position": ["QB", "QB", "QB"],
                "player_id": [1, 2, 1],
                "composite_grade": [60.0, 90.0, 60.0],
                "snaps": [300, 100, 200],
            }
        )
        line = pd.DataFrame({"team_id": [7, 8], "ol_grade": [70.0, 80.0]})
        got = aggregate_per_position(players, line).set_index(["team_id", "position"])
        assert got.loc[(7, "QB"), "position_grade"] == pytest.approx(67.5)
        assert got.loc[(8, "QB"), "position_grade"] == pytest.approx(60.0)
        assert got.loc[(7, "OL"), "position_grade"] == pytest.approx(70.0)
        assert set(got["phase"]) == {"offense"}
