"""Tests for team grading (ADR-0026, ADR-0037): per-position aggregation into
Offense / Defense / ST and Overall, and the mix with team results."""

from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from nfl_grades.grading.team import compute_grades, mix_results
from nfl_grades.grading.weights import TEAM_V1_PHASE_WEIGHTS

OFFENSE = ["QB", "RB", "WR", "TE"]
DEFENSE = ["EDGE", "iDL", "LB", "CB", "S"]
SPECIAL = ["K", "P"]


def _players(positions: list[str], seed: int = 0) -> pd.DataFrame:
    """One graded player per (team, position) for 32 teams."""
    rng = np.random.default_rng(seed)
    rows = [
        {
            "team_id": team_id,
            "position": pos,
            "player_id": team_id * 100 + i,
            "composite_z": float(rng.normal()),
            "composite_grade": 50.0,
            "snaps": 500,
        }
        for team_id in range(1, 33)
        for i, pos in enumerate(positions)
    ]
    return pd.DataFrame(rows)


def _ol(seed: int = 1) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    return pd.DataFrame(
        {"team_id": range(1, 33), "ol_z": rng.normal(size=32), "ol_grade": 50.0}
    )


def _results(seed: int = 2) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    return pd.DataFrame(
        {"offense_epa": rng.normal(size=32), "defense_epa": rng.normal(size=32)},
        index=range(1, 33),
    )


def _standardize(s: pd.Series) -> pd.Series:
    return (s - s.mean()) / s.std(ddof=1)


class TestMissingPhase:
    def test_team_grades_exist_before_kickers_and_punters_are_graded(self) -> None:
        grades, _ = compute_grades(_players(OFFENSE + DEFENSE), _ol(), _results())
        assert grades["st_grade"].isna().all()
        assert grades[["overall_grade", "offense_grade", "defense_grade"]].notna().all().all()

    def test_overall_renormalizes_over_the_phases_present(self) -> None:
        grades, _ = compute_grades(_players(OFFENSE + DEFENSE), _ol(), _results())
        w_off, w_def = TEAM_V1_PHASE_WEIGHTS["offense"], TEAM_V1_PHASE_WEIGHTS["defense"]
        expected = _standardize(
            (w_off * grades["offense_z"] + w_def * grades["defense_z"]) / (w_off + w_def)
        )
        assert grades["overall_z"].to_numpy() == pytest.approx(expected.to_numpy())

    def test_full_season_overall_uses_every_phase(self) -> None:
        grades, _ = compute_grades(_players(OFFENSE + DEFENSE + SPECIAL), _ol(), _results())
        assert grades["st_grade"].notna().all()
        expected = _standardize(
            sum(grades[f"{phase}_z"] * w for phase, w in TEAM_V1_PHASE_WEIGHTS.items())
        )
        assert grades["overall_z"].to_numpy() == pytest.approx(expected.to_numpy())


class TestUngradableTeams:
    def test_team_without_defense_grades_is_left_out_of_the_cohort(self) -> None:
        players = _players(OFFENSE + DEFENSE + SPECIAL)
        players = players[~((players["team_id"] == 1) & players["position"].isin(DEFENSE))]
        grades, components = compute_grades(players, _ol(), _results())
        assert 1 not in set(grades["team_id"])
        assert 1 not in set(components["team_id"])
        # The 31 graded teams alone set the Overall scale.
        assert grades["overall_z"].mean() == pytest.approx(0.0, abs=1e-9)
        assert grades["overall_z"].std(ddof=1) == pytest.approx(1.0)


class TestResults:
    def test_players_and_results_count_equally(self) -> None:
        players = pd.Series([1.0, -1.0, 0.0])
        mixed = mix_results(players, pd.Series([-10.0, 10.0, 0.0]))
        assert mixed.to_numpy() == pytest.approx([0.0, 0.0, 0.0])

    def test_results_move_offense_and_defense_but_not_kicking(self) -> None:
        players = _players(OFFENSE + DEFENSE + SPECIAL)
        a, _ = compute_grades(players, _ol(), _results(2))
        b, _ = compute_grades(players, _ol(), _results(3))
        assert not np.allclose(a["offense_z"], b["offense_z"])
        assert not np.allclose(a["defense_z"], b["defense_z"])
        assert a["st_z"].to_numpy() == pytest.approx(b["st_z"].to_numpy())
        assert a["offense_players_z"].to_numpy() == pytest.approx(b["offense_players_z"].to_numpy())
