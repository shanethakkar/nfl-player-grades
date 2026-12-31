"""Tests for replacing PFR per-game sums with season totals (ADR-0040)."""

from __future__ import annotations

import pandas as pd

from nfl_grades.ingest._pfr_totals import DEF_TOTALS, games_ahead, restate

COLUMNS = {"def_targets": "targets", "def_yards_allowed": "yards", "def_ints": "ints"}


def _agg(rows: list[tuple[str, int, int, int, int]]) -> pd.DataFrame:
    return pd.DataFrame(rows, columns=["pfr_player_id", "games", "targets", "yards", "ints"])


def _totals(rows: list[dict]) -> pd.DataFrame:
    base = {"tm": "KC", "g": 15.0, "tgt": 0.0, "yds": 0.0, "int": 0.0}
    return pd.DataFrame([{**base, **r} for r in rows])


def _restate(agg: pd.DataFrame, totals: pd.DataFrame) -> pd.DataFrame:
    return restate(agg, totals, COLUMNS, DEF_TOTALS).set_index("pfr_player_id")


class TestRestate:
    def test_a_game_missing_from_the_per_game_rows_is_restored(self) -> None:
        out = _restate(
            _agg([("WillNo01", 14, 72, 324, 3)]),
            _totals([{"pfr_id": "WillNo01", "tgt": 74.0, "yds": 324.0, "int": 4.0}]),
        )
        assert out.loc["WillNo01"].tolist() == [15, 74, 324, 4]

    def test_a_traded_player_uses_his_combined_row(self) -> None:
        out = _restate(
            _agg([("A", 13, 53, 373, 0)]),
            _totals(
                [
                    {"pfr_id": "A", "tm": "2TM", "g": 14.0, "tgt": 56.0},
                    {"pfr_id": "A", "tm": "BUF", "g": 7.0, "tgt": 23.0},
                    {"pfr_id": "A", "tm": "TEN", "g": 7.0, "tgt": 33.0},
                ]
            ),
        )
        assert out.loc["A", "targets"] == 56

    def test_a_player_without_a_pfr_id_keeps_his_per_game_sums(self) -> None:
        out = _restate(
            _agg([("MurpBy00", 15, 74, 499, 5)]),
            _totals([{"pfr_id": None, "tgt": 73.0}, {"pfr_id": "B", "tgt": 4.0}]),
        )
        assert out.loc["MurpBy00", "targets"] == 74

    def test_totals_that_lag_the_per_game_rows_are_not_used(self) -> None:
        out = _restate(
            _agg([("A", 15, 70, 400, 2)]), _totals([{"pfr_id": "A", "g": 14.0, "tgt": 65.0}])
        )
        assert out.loc["A", "targets"] == 70

    def test_a_player_only_in_the_totals_is_added_and_blanks_are_zero(self) -> None:
        out = _restate(
            _agg([("A", 15, 70, 400, 2)]),
            _totals([{"pfr_id": "A", "tgt": 70.0}, {"pfr_id": "B", "tgt": 3.0, "yds": None}]),
        )
        assert out.loc["B"].tolist() == [15, 3, 0, 0]


def test_games_ahead_names_teams_past_the_week() -> None:
    schedule = pd.DataFrame(
        {
            "game_type": "REG",
            "week": [1, 1, 2, 2],
            "home_team": ["KC", "BUF", "KC", "LA"],
            "away_team": ["LA", "SF", "BUF", "SF"],
        }
    )
    totals = pd.DataFrame({"tm": ["KC", "BUF", "2TM"], "g": [2.0, 1.0, 5.0]})
    assert games_ahead(totals, schedule, 1) == ["KC"]
    assert games_ahead(totals, schedule, 2) == []
