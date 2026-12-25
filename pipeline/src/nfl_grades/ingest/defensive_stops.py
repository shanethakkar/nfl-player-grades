"""Ingest stops and team snaps into defensive_stops (per-season totals).

A stop is a tackle on a play that lost the offense expected points (EPA below
zero), so a tackle eight yards downfield on 2nd-and-10 doesn't count and one
short of the sticks does. Solo tackles count 1 and shared ones 0.5.

``team_snaps`` is how many snaps his defense played in the games he appeared
in, which makes ``snaps_defense / team_snaps`` the share of the game he's
trusted with. Games he missed don't count against him.

Sources: pbp (tacklers) and snap_counts. Regular season only. Used by the LB,
CB and S Formulas (ADR-0036).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Connection

from nfl_grades.db import get_engine, pipeline_run
from nfl_grades.ingest._cache import cache_or_fetch

logger = logging.getLogger(__name__)

DEFENSIVE_STOPS_MIN_SEASON: int = 2016

# pbp tackler column -> credit for the tackle.
TACKLER_CREDIT: dict[str, float] = {
    "solo_tackle_1_player_id": 1.0,
    "solo_tackle_2_player_id": 1.0,
    "tackle_with_assist_1_player_id": 0.5,
    "tackle_with_assist_2_player_id": 0.5,
    "assist_tackle_1_player_id": 0.5,
    "assist_tackle_2_player_id": 0.5,
    "assist_tackle_3_player_id": 0.5,
    "assist_tackle_4_player_id": 0.5,
}


@dataclass(frozen=True)
class RunResult:
    season: int
    rows_written: int
    rows_skipped_no_match: int


def run(season: int, *, refresh: bool = False) -> RunResult:
    """Fetch pbp and snap counts and replace the season's rows."""
    if season < DEFENSIVE_STOPS_MIN_SEASON:
        raise ValueError(
            f"defensive_stops begins in {DEFENSIVE_STOPS_MIN_SEASON}; got season={season}"
        )
    stops = count_stops(cache_or_fetch("pbp", season=season, refresh=refresh))
    snaps = team_snaps(cache_or_fetch("snap_counts", season=season, refresh=refresh))

    with pipeline_run("ingest:defensive_stops", season=season) as handle:
        with get_engine().begin() as conn:
            players = pd.DataFrame(
                conn.execute(
                    text("SELECT player_id, gsis_id, pfr_id FROM players WHERE pfr_id IS NOT NULL")
                ).mappings()
            )
            rows = _build_rows(stops, snaps, players, season)
            _replace(conn, rows, season)
        result = RunResult(season, len(rows), len(snaps) - len(rows))
        handle.rows_written = result.rows_written
        handle.note(f"written={result.rows_written} no_match={result.rows_skipped_no_match}")
    return result


def count_stops(pbp: pd.DataFrame) -> pd.DataFrame:
    """Run and pass stops per tackler: gsis_id, run_stops, pass_stops."""
    plays = pbp[
        (pbp["season_type"] == "REG") & pbp["play_type"].isin(["run", "pass"]) & (pbp["epa"] < 0)
    ]
    credits = pd.concat(
        [
            pd.DataFrame(
                {"gsis_id": plays[col], "dropback": plays["qb_dropback"] == 1, "credit": credit}
            )
            for col, credit in TACKLER_CREDIT.items()
        ]
    ).dropna(subset=["gsis_id"])
    credits["run_stops"] = credits["credit"].where(~credits["dropback"], 0.0)
    credits["pass_stops"] = credits["credit"].where(credits["dropback"], 0.0)
    return credits.groupby("gsis_id", as_index=False)[["run_stops", "pass_stops"]].sum()


def team_snaps(snap_counts: pd.DataFrame) -> pd.DataFrame:
    """Team defensive snaps in each player's games: pfr_id, team_snaps.

    The source has each player's snaps and rounded share, not the team total,
    so the total comes from whoever played most, where rounding matters least.
    """
    played = snap_counts[(snap_counts["game_type"] == "REG") & (snap_counts["defense_snaps"] > 0)]
    most = played.sort_values("defense_snaps").groupby(["team", "week"]).tail(1)
    totals = most.assign(team_snaps=most["defense_snaps"] / most["defense_pct"])
    merged = played.merge(totals[["team", "week", "team_snaps"]], on=["team", "week"])
    out = merged.groupby("pfr_player_id", as_index=False)["team_snaps"].sum()
    out["team_snaps"] = out["team_snaps"].round().astype(int)
    return out.rename(columns={"pfr_player_id": "pfr_id"})


def _build_rows(
    stops: pd.DataFrame, snaps: pd.DataFrame, players: pd.DataFrame, season: int
) -> list[dict[str, object]]:
    """One row per player who took a defensive snap, zero stops included."""
    df = snaps.merge(players, on="pfr_id").merge(stops, on="gsis_id", how="left")
    df[["run_stops", "pass_stops"]] = df[["run_stops", "pass_stops"]].fillna(0.0)
    return [
        {
            "player_id": int(r.player_id),
            "season": season,
            "run_stops": float(r.run_stops),
            "pass_stops": float(r.pass_stops),
            "team_snaps": int(r.team_snaps),
        }
        for r in df.itertuples()
    ]


def _replace(conn: Connection, rows: list[dict[str, object]], season: int) -> None:
    conn.execute(text("DELETE FROM defensive_stops WHERE season = :season"), {"season": season})
    if rows:
        conn.execute(
            text("""
                INSERT INTO defensive_stops (player_id, season, run_stops, pass_stops, team_snaps)
                VALUES (:player_id, :season, :run_stops, :pass_stops, :team_snaps)
            """),
            rows,
        )


__all__ = ["DEFENSIVE_STOPS_MIN_SEASON", "RunResult", "count_stops", "run", "team_snaps"]
