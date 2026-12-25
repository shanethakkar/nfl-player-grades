"""Tests for stops from play-by-play and team snaps from snap counts."""

from __future__ import annotations

import pandas as pd

from nfl_grades.ingest.defensive_stops import TACKLER_CREDIT, count_stops, team_snaps


def _pbp(rows: list[dict]) -> pd.DataFrame:
    base = {"season_type": "REG", "play_type": "run", "epa": -0.5, "qb_dropback": 0}
    return pd.DataFrame([{**base, **dict.fromkeys(TACKLER_CREDIT), **r} for r in rows])


class TestCountStops:
    def test_only_tackles_that_hurt_the_offense_count(self) -> None:
        got = count_stops(
            _pbp(
                [
                    {"solo_tackle_1_player_id": "A"},
                    {"solo_tackle_1_player_id": "A", "epa": 0.4},
                    {"solo_tackle_1_player_id": "A", "season_type": "POST"},
                    {"solo_tackle_1_player_id": "A", "play_type": "punt"},
                ]
            )
        )
        assert got.to_dict("records") == [{"gsis_id": "A", "run_stops": 1.0, "pass_stops": 0.0}]

    def test_shared_tackles_count_half_and_dropbacks_are_pass_stops(self) -> None:
        got = count_stops(
            _pbp(
                [
                    {
                        "tackle_with_assist_1_player_id": "A",
                        "assist_tackle_1_player_id": "B",
                        "play_type": "pass",
                        "qb_dropback": 1,
                    },
                    {"solo_tackle_1_player_id": "B"},
                ]
            )
        ).set_index("gsis_id")
        assert got.loc["A"].tolist() == [0.0, 0.5]
        assert got.loc["B"].tolist() == [1.0, 0.5]


def _snaps(rows: list[tuple[str, int, int, float]], game_type: str = "REG") -> pd.DataFrame:
    df = pd.DataFrame(rows, columns=["pfr_player_id", "week", "defense_snaps", "defense_pct"])
    return df.assign(team="KC", game_type=game_type)


class TestTeamSnaps:
    def test_counts_only_games_he_played_on_defense(self) -> None:
        got = team_snaps(
            _snaps(
                [
                    ("full", 1, 60, 1.0),
                    ("full", 2, 70, 1.0),
                    ("part", 1, 20, 0.33),
                    ("part", 2, 0, 0.0),
                ]
            )
        )
        assert got.set_index("pfr_id")["team_snaps"].to_dict() == {"full": 130, "part": 60}

    def test_drops_the_postseason(self) -> None:
        assert team_snaps(_snaps([("A", 19, 60, 1.0)], game_type="WC")).empty
