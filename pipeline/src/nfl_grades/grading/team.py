"""Team grades (ADR-0038).

Offense, Defense and special teams are graded on what the team did, not on its
players' grades. Each is the weighted average of its standardized results
(``team_results``), standardized across the season's 32 teams and put on the
same 0-100 scale as players. Overall is the weighted average of the three.

Beside them, ``team_grade_components`` holds a team's grade at each position:
the average of its players' season grades, weighted by the snaps each took for
that team. The offensive line has one grade per team already. These explain
who played well and carry no weight in the team grade.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

import numpy as np
import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Connection

from nfl_grades.db import pipeline_run, transaction
from nfl_grades.grading import composite, progress, sigmoid, team_results
from nfl_grades.grading.weights import TEAM_V3_PHASE_WEIGHTS, TEAM_V3_PHASES

logger = logging.getLogger(__name__)

# Which side of the ball each position is listed under.
POSITION_PHASES: dict[str, str] = {
    **dict.fromkeys(("QB", "OL", "WR", "RB", "TE"), "offense"),
    **dict.fromkeys(("EDGE", "iDL", "LB", "CB", "S"), "defense"),
    **dict.fromkeys(("K", "P"), "st"),
}

# Which snap column per position. Defensive players get their defense
# snaps even if they touched ST; ST grade uses snaps_special.
SNAP_COL_OFFENSE = {"QB", "RB", "WR", "TE"}  # OL handled separately
SNAP_COL_DEFENSE = {"EDGE", "iDL", "LB", "CB", "S"}
SNAP_COL_ST = {"K", "P"}


@dataclass(frozen=True)
class RunResult:
    season: int
    n_teams: int
    n_components: int


# ---------------------------------------------------------------------------
# Data loading
# ---------------------------------------------------------------------------


def _load_player_position_data(conn: Connection, season: int) -> pd.DataFrame:
    """One row per (team_id, season, position, player_id) with the player's
    composite_grade and the snaps he played for that team in the right phase."""
    sql = text(
        """
        SELECT
            ts.team_id,
            sg.season,
            sg.position,
            sg.player_id,
            sg.composite_grade,
            ts.snaps_offense,
            ts.snaps_defense,
            ts.snaps_special
        FROM season_grades sg
        JOIN player_team_snaps ts
          ON ts.player_id = sg.player_id AND ts.season = sg.season
        WHERE sg.season = :season
          AND sg.position IN ('QB','RB','WR','TE','EDGE','iDL','LB','CB','S','K','P')
        """
    )
    df = pd.read_sql(sql, conn, params={"season": season})

    # Pick the right snap column per position.
    def snaps_for(row: pd.Series) -> int:
        if row["position"] in SNAP_COL_OFFENSE:
            return int(row["snaps_offense"] or 0)
        if row["position"] in SNAP_COL_DEFENSE:
            return int(row["snaps_defense"] or 0)
        if row["position"] in SNAP_COL_ST:
            return int(row["snaps_special"] or 0)
        return 0

    df["snaps"] = df.apply(snaps_for, axis=1)
    df = df[df["snaps"] > 0].copy()
    return df


def _load_ol_grades(conn: Connection, season: int) -> pd.DataFrame:
    """One row per team_id with the OL composite_grade."""
    sql = text(
        """
        SELECT
            team_id,
            composite_grade AS ol_grade
        FROM team_ol_grades
        WHERE season = :season
        """
    )
    return pd.read_sql(sql, conn, params={"season": season})


# ---------------------------------------------------------------------------
# Aggregation
# ---------------------------------------------------------------------------


def aggregate_per_position(
    player_df: pd.DataFrame, ol_df: pd.DataFrame
) -> pd.DataFrame:
    """Snap-weighted grade for each position on each team.

    Returns one row per (team_id, phase, position) with:
      position_grade — snap-weighted mean of player composite_grade
      total_snaps   — denominator
      n_players     — distinct players contributing
    OL is appended directly from team_ol_grades (no aggregation).
    """
    grp = player_df.groupby(["team_id", "position"])

    def _agg(g: pd.DataFrame) -> pd.Series:
        return pd.Series(
            {
                "position_grade": float(
                    np.average(g["composite_grade"], weights=g["snaps"])
                ),
                "total_snaps": int(g["snaps"].sum()),
                "n_players": int(len(g)),
            }
        )

    per_pos = grp.apply(_agg, include_groups=False).reset_index()

    # OL: plug in team_ol_grades directly.
    ol_rows = ol_df.assign(
        position="OL",
        position_grade=ol_df["ol_grade"],
        total_snaps=0,
        n_players=5,  # nominal — an OL is 5 players, no per-player attribution
    )[["team_id", "position", "position_grade", "total_snaps", "n_players"]]

    out = pd.concat([per_pos, ol_rows], ignore_index=True)
    return out.assign(phase=out["position"].map(POSITION_PHASES))


def _standardize(s: pd.Series) -> pd.Series:
    """Z-standardize a Series (mean 0, SD 1, ddof=1). Constant inputs return 0s."""
    valid = s.dropna()
    if len(valid) < 2:
        return s * 0.0
    mu = float(valid.mean())
    sd = float(valid.std(ddof=1))
    if sd == 0:
        return s * 0.0
    return (s - mu) / sd


# ---------------------------------------------------------------------------
# Top-level run
# ---------------------------------------------------------------------------


def compute_grades(results: pd.DataFrame) -> pd.DataFrame:
    """Grade every team from its results, indexed by team_id
    (``team_results.load``). Returns one row per team: ``results`` plus a
    _z, _grade and _percentile for each phase and for overall."""
    result_z = results.apply(_standardize)
    phase_z = pd.DataFrame(
        {
            phase: _standardize(composite.combine(result_z, weights))
            for phase, weights in TEAM_V3_PHASES.items()
        }
    )
    phase_z["overall"] = _standardize(composite.combine(phase_z, TEAM_V3_PHASE_WEIGHTS))

    out = results.copy()
    for name, z in phase_z.items():
        out[f"{name}_z"] = z
        out[f"{name}_grade"] = sigmoid.to_grade(z.to_numpy())
        out[f"{name}_percentile"] = z.rank(pct=True) * 100.0
    return out.rename_axis("team_id").reset_index()


# ---------------------------------------------------------------------------
# DB write
# ---------------------------------------------------------------------------


def _float_or_none(x: object) -> float | None:
    return None if pd.isna(x) else float(x)  # type: ignore[arg-type]


def write_results(
    conn: Connection,
    team_grades: pd.DataFrame,
    components: pd.DataFrame,
    season: int,
    *,
    through_week: int | None = None,
) -> tuple[int, int]:
    """Idempotent — delete-then-insert for the season. ``through_week``
    marks the grades Provisional (None: completed season)."""
    conn.execute(text("DELETE FROM team_grade_components WHERE season = :s"), {"s": season})
    conn.execute(text("DELETE FROM team_grades WHERE season = :s"), {"s": season})

    n_grades = 0
    for _, row in team_grades.iterrows():
        conn.execute(
            text(
                """
                INSERT INTO team_grades (
                    team_id, season,
                    overall_grade, offense_grade, defense_grade, st_grade,
                    overall_z, offense_z, defense_z, st_z,
                    overall_percentile, offense_percentile, defense_percentile, st_percentile,
                    offense_epa, offense_success, defense_epa, defense_success, st_epa,
                    through_week
                ) VALUES (
                    :team_id, :season,
                    :overall_grade, :offense_grade, :defense_grade, :st_grade,
                    :overall_z, :offense_z, :defense_z, :st_z,
                    :overall_percentile, :offense_percentile, :defense_percentile, :st_percentile,
                    :offense_epa, :offense_success, :defense_epa, :defense_success, :st_epa,
                    :through_week
                )
                """
            ),
            {
                "team_id": int(row["team_id"]),
                "season": season,
                "overall_grade": float(row["overall_grade"]),
                "offense_grade": float(row["offense_grade"]),
                "defense_grade": float(row["defense_grade"]),
                "st_grade": _float_or_none(row["st_grade"]),
                "overall_z": float(row["overall_z"]),
                "offense_z": float(row["offense_z"]),
                "defense_z": float(row["defense_z"]),
                "st_z": _float_or_none(row["st_z"]),
                "overall_percentile": _float_or_none(row["overall_percentile"]),
                "offense_percentile": _float_or_none(row["offense_percentile"]),
                "defense_percentile": _float_or_none(row["defense_percentile"]),
                "st_percentile": _float_or_none(row["st_percentile"]),
                "offense_epa": float(row["offense_epa"]),
                "offense_success": float(row["offense_success"]),
                "defense_epa": float(row["defense_epa"]),
                "defense_success": float(row["defense_success"]),
                "st_epa": _float_or_none(row["st_epa"]),
                "through_week": through_week,
            },
        )
        n_grades += 1

    n_components = 0
    for _, row in components.iterrows():
        conn.execute(
            text(
                """
                INSERT INTO team_grade_components (
                    team_id, season, phase, position,
                    position_grade, n_players, total_snaps
                ) VALUES (
                    :team_id, :season, :phase, :position,
                    :position_grade, :n_players, :total_snaps
                )
                """
            ),
            {
                "team_id": int(row["team_id"]),
                "season": season,
                "phase": row["phase"],
                "position": row["position"],
                "position_grade": float(row["position_grade"]),
                "n_players": int(row["n_players"]),
                "total_snaps": int(row["total_snaps"]),
            },
        )
        n_components += 1

    return n_grades, n_components


def run(season: int, *, conn: Connection | None = None) -> RunResult:
    """Grade every team for one season. Idempotent. Pass ``conn`` to write
    inside the caller's transaction."""
    with pipeline_run("grading:team", season=season) as handle:
        with transaction(conn) as conn:
            season_progress = progress.load(conn, season)
            player_df = _load_player_position_data(conn, season)
            ol_df = _load_ol_grades(conn, season)
            results = team_results.load(conn, season)
            if player_df.empty or ol_df.empty or results.empty:
                logger.warning(
                    "team grading: missing data for season %d "
                    "(player rows=%d, ol rows=%d, team results=%d) — skipping",
                    season, len(player_df), len(ol_df), len(results),
                )
                return RunResult(season=season, n_teams=0, n_components=0)

            team_grades = compute_grades(results)
            components = aggregate_per_position(player_df, ol_df)
            n_grades, n_components = write_results(
                conn, team_grades, components, season,
                through_week=season_progress.through_week,
            )

        handle.rows_written = n_grades
        handle.note(f"teams_graded={n_grades} components={n_components}")

    return RunResult(season=season, n_teams=n_grades, n_components=n_components)


__all__ = ["RunResult", "aggregate_per_position", "compute_grades", "run"]
