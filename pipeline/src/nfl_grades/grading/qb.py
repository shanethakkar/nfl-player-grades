"""QB grading pipeline (ADR-0013, ADR-0033, ADR-0035).

Flow:
    1. ``extract_features``: SQL against ``plays`` to get per-player raw
       aggregates (EPA per play, CPOE, success rate) + sample sizes, then
       the same rates adjusted for the defenses faced.
    2. ``compute_grades``: pure-python pipeline —
         shrink → z-score → composite → sigmoid → percentile rank.
    3. ``write_results``: upsert stat_components + season_grades rows.

Public entry point: ``run(season)``.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

import pandas as pd
from sqlalchemy import text
from sqlalchemy.engine import Connection

from nfl_grades.db import pipeline_run, transaction
from nfl_grades.grading import empirical_bayes, opponent_rates, preview, progress, scoring, zscore
from nfl_grades.grading.era_tier import _era_tier_for_season
from nfl_grades.grading.filters import (
    QB_DESIGNED_RUN_FILTER_SQL,
    QB_DROPBACK_FILTER_SQL,
    QB_DROPBACK_PLAYER_SQL,
    WEEK_PARITY_SQL,
)
from nfl_grades.grading.progress import COMPLETE, SeasonProgress
from nfl_grades.grading.weights import (
    QB_V1_CONFIDENCE_FULL_DROPBACKS,
    QB_V1_QUALIFIED_MIN_DROPBACKS,
    QB_V1_RAW_VALUE_COLS,
    QB_V1_SAMPLE_SIZE_COLS,
    QB_V1_SHRINKAGE_K,
    QB_V1_WEIGHTS,
)

logger = logging.getLogger(__name__)

POSITION = "QB"


@dataclass(frozen=True)
class RunResult:
    season: int
    n_qbs_total: int
    n_qbs_qualified: int
    stat_components_written: int
    season_grades_written: int


def run(season: int, *, conn: Connection | None = None) -> RunResult:
    """Run the full QB v1 grading pipeline for one season.

    Idempotent: re-writes all stat_components and season_grades rows
    that belong to (season, position='QB'). A season still in progress
    gets Provisional grades (see ``progress``). Pass ``conn`` to write
    inside the caller's transaction.
    """
    with pipeline_run("grading:qb", season=season) as handle:
        with transaction(conn) as conn:
            season_progress = progress.load(conn, season)
            features = extract_features(conn, season)
            if features.empty:
                logger.warning("no QB dropbacks found for season %d", season)
                result = RunResult(season, 0, 0, 0, 0)
                handle.rows_written = 0
                handle.note("no data")
                return result

            graded = compute_grades(
                features,
                progress=season_progress,
                composite_sd=preview.composite_sd_for(conn, POSITION, season_progress),
            )

            n_components, n_grades = write_results(
                conn, graded, season, through_week=season_progress.through_week
            )

        result = RunResult(
            season=season,
            n_qbs_total=len(graded),
            n_qbs_qualified=int(graded["qualified"].sum()),
            stat_components_written=n_components,
            season_grades_written=n_grades,
        )
        handle.rows_written = n_grades
        handle.note(f"qbs_total={result.n_qbs_total} qbs_qualified={result.n_qbs_qualified}")
    return result


# ---------------------------------------------------------------------------
# 1. Extract features from plays
# ---------------------------------------------------------------------------

# Filter ``players.position = 'QB'`` so non-QB passers (WRs/RBs throwing
# trick-play passes, emergency wildcat snaps, etc.) don't end up graded
# as quarterbacks. Without this, the home-page "low-volume passers"
# section fills up with single-dropback gadget throwers.

_FEATURES_SQL = text(f"""
    WITH dropbacks AS (
        SELECT {QB_DROPBACK_PLAYER_SQL} AS gsis_id, pass_attempt, cpoe, epa, success
        FROM plays
        WHERE season = :season
          AND {QB_DROPBACK_FILTER_SQL}
          AND {WEEK_PARITY_SQL}
    )
    , designed_runs AS (
        SELECT rusher_player_id AS gsis_id, COUNT(*) AS n, SUM(epa) AS epa
        FROM plays
        WHERE season = :season
          AND {QB_DESIGNED_RUN_FILTER_SQL}
          AND {WEEK_PARITY_SQL}
        GROUP BY rusher_player_id
    )
    SELECT
        pl.gsis_id                               AS gsis_id,
        p.player_id                              AS player_id,
        p.full_name                              AS full_name,
        COUNT(*)                                 AS n_dropbacks,
        COUNT(*) FILTER (WHERE pl.pass_attempt AND pl.cpoe IS NOT NULL) AS n_pass_attempts,
        COUNT(*) + COALESCE(MAX(r.n), 0)         AS n_plays,
        (SUM(pl.epa) + COALESCE(MAX(r.epa), 0))
            / (COUNT(pl.epa) + COALESCE(MAX(r.n), 0)) AS epa_per_play,
        AVG(pl.cpoe) FILTER (WHERE pl.pass_attempt AND pl.cpoe IS NOT NULL) AS cpoe,
        AVG(pl.success::int)                     AS success_rate
    FROM dropbacks pl
    JOIN players p ON p.gsis_id = pl.gsis_id
    LEFT JOIN designed_runs r ON r.gsis_id = pl.gsis_id
    WHERE p.position = 'QB'
    GROUP BY pl.gsis_id, p.player_id, p.full_name
    HAVING COUNT(*) >= 1
""")


_DROPBACK_PLAYS_SQL = f"""
    SELECT {QB_DROPBACK_PLAYER_SQL} AS gsis_id, posteam, defteam, week,
           CASE WHEN pass_attempt THEN cpoe END::float AS cpoe,
           success::int AS success
    FROM plays
    WHERE season = :season AND {QB_DROPBACK_FILTER_SQL}
"""

# Dropbacks plus designed runs: everything a QB does with the ball.
_ALL_PLAYS_SQL = f"""
    SELECT {QB_DROPBACK_PLAYER_SQL} AS gsis_id, posteam, defteam, week, epa::float AS epa
    FROM plays
    WHERE season = :season AND {QB_DROPBACK_FILTER_SQL}
    UNION ALL
    SELECT rusher_player_id, posteam, defteam, week, epa::float
    FROM plays
    WHERE season = :season AND {QB_DESIGNED_RUN_FILTER_SQL}
"""


def extract_features(
    conn: Connection, season: int, *, week_parity: int | None = None
) -> pd.DataFrame:
    """Pull per-QB raw components from ``plays``.

    ``week_parity`` 1 or 0 keeps only odd or even weeks (the evaluation
    harness's split halves); None (the default) keeps the whole season.

    Returns a DataFrame with columns:
        player_id, gsis_id, full_name,
        n_dropbacks, n_pass_attempts, n_plays,
        epa_per_play, cpoe, success_rate,
        and the opponent-adjusted <rate>_adj the Formula scores
    """
    rows = (
        conn.execute(_FEATURES_SQL, {"season": season, "week_parity": week_parity})
        .mappings()
        .all()
    )
    df = pd.DataFrame(rows)
    if df.empty:
        return df
    # Cast the decimal-typed aggregates to plain floats so numpy math works.
    for col in ("epa_per_play", "cpoe", "success_rate"):
        df[col] = df[col].astype(float)
    for col in ("n_dropbacks", "n_pass_attempts", "n_plays"):
        df[col] = df[col].astype(int)
    df = opponent_rates.add_adjusted(
        conn, df, season, source=_ALL_PLAYS_SQL, values={"epa_per_play": "epa"},
        week_parity=week_parity,
    )
    return opponent_rates.add_adjusted(
        conn, df, season, source=_DROPBACK_PLAYS_SQL,
        values={"cpoe": "cpoe", "success_rate": "success"}, week_parity=week_parity,
    )


# ---------------------------------------------------------------------------
# 2. Compute grades
# ---------------------------------------------------------------------------


# Map (component_name -> (raw_value_col, sample_size_col)).
_COMPONENT_SPECS: dict[str, tuple[str, str]] = {
    component: (raw_col, QB_V1_SAMPLE_SIZE_COLS[component])
    for component, raw_col in QB_V1_RAW_VALUE_COLS.items()
}


def qualified(features: pd.DataFrame, progress: SeasonProgress = COMPLETE) -> pd.Series:
    """Qualified QBs: enough dropbacks for the season so far (ADR-0013)."""
    return features["n_dropbacks"] >= progress.scale(QB_V1_QUALIFIED_MIN_DROPBACKS)


def compute_grades(
    features: pd.DataFrame,
    *,
    progress: SeasonProgress = COMPLETE,
    composite_sd: float | None = None,
) -> pd.DataFrame:
    """Apply shrinkage, z-score, composite, sigmoid, percentile rank.

    Volume thresholds pro-rate to ``progress``; ``composite_sd`` is passed
    to ``scoring.score`` (the pooled SD for a Provisional season).

    Input:  one row per player, columns per ``extract_features``.
    Output: same rows plus columns:
        - raw_<component>, adjusted_<component>, z_<component>
        - composite_z, grade, percentile
        - qualified, confidence
    """
    df = features.copy()
    df["qualified"] = qualified(df, progress)
    df["confidence"] = (
        df["n_dropbacks"].astype(float) / progress.scale(QB_V1_CONFIDENCE_FULL_DROPBACKS)
    ).clip(upper=1.0)

    # --- per-component: shrink + z-score ---
    z_frame = pd.DataFrame(index=df.index)
    for component, (raw_col, n_col) in _COMPONENT_SPECS.items():
        raw = df[raw_col]
        n = df[n_col]
        k = QB_V1_SHRINKAGE_K[component]
        shrunk = empirical_bayes.shrink_series(raw, n, k=k)
        z = zscore.zscore(shrunk, qualified_mask=df["qualified"])
        df[f"raw_{component}"] = df[opponent_rates.display_column(raw_col)]
        df[f"adjusted_{component}"] = shrunk
        df[f"z_{component}"] = z
        z_frame[component] = z

    # A QB missing a Component (no pass attempts -> no CPOE) is graded on
    # the Components they have, with weights renormalized (ADR-0028).
    return df.assign(
        **scoring.score(z_frame, QB_V1_WEIGHTS, df["qualified"], composite_sd=composite_sd)
    )


# ---------------------------------------------------------------------------
# 3. Write to stat_components + season_grades
# ---------------------------------------------------------------------------


_DELETE_STAT_COMPONENTS = text("""
    DELETE FROM stat_components
    WHERE season = :season
      AND component_name LIKE 'qb_%'
""")

_DELETE_SEASON_GRADES = text("""
    DELETE FROM season_grades
    WHERE season = :season AND position = :position
""")

_INSERT_STAT_COMPONENTS = text("""
    INSERT INTO stat_components
        (player_id, season, component_name, raw_value, adjusted_value, z_score, sample_size,
         used_in_composite)
    VALUES
        (:player_id, :season, :component_name, :raw_value, :adjusted_value, :z_score, :sample_size,
         :used_in_composite)
""")

_INSERT_SEASON_GRADES = text("""
    INSERT INTO season_grades
        (player_id, season, position, composite_grade, composite_z,
         percentile, confidence, data_tier, qualified, role, data_tier_reason,
         through_week)
    VALUES
        (:player_id, :season, :position, :composite_grade, :composite_z,
         :percentile, :confidence, :data_tier, :qualified, :role, :data_tier_reason,
         :through_week)
""")


def write_results(
    conn: Connection, graded: pd.DataFrame, season: int, *, through_week: int | None = None
) -> tuple[int, int]:
    """Upsert stat_components + season_grades. Returns (n_components, n_grades).

    ``through_week`` marks the grades Provisional (None: completed season).
    """
    components = list(_COMPONENT_SPECS.keys())
    era_tier, era_reason = _era_tier_for_season(season)

    # --- stat_components rows (wide -> long) ---
    component_rows: list[dict[str, object]] = []
    for component, (_raw_col, n_col) in _COMPONENT_SPECS.items():
        for _, r in graded.iterrows():
            raw = r[f"raw_{component}"]
            adj = r[f"adjusted_{component}"]
            z = r[f"z_{component}"]
            component_rows.append(
                {
                    "player_id": int(r["player_id"]),
                    "season": season,
                    "component_name": component,
                    "raw_value": None if pd.isna(raw) else float(raw),
                    "adjusted_value": None if pd.isna(adj) else float(adj),
                    "z_score": None if pd.isna(z) else float(z),
                    "sample_size": int(r[n_col]),
                    "used_in_composite": True,
                }
            )

    conn.execute(_DELETE_STAT_COMPONENTS, {"season": season, "components": components})
    if component_rows:
        conn.execute(_INSERT_STAT_COMPONENTS, component_rows)

    # --- season_grades rows ---
    grade_rows: list[dict[str, object]] = []
    for _, r in graded.iterrows():
        if pd.isna(r["grade"]):
            # No Component z-scores at all: nothing to grade.
            continue
        grade_rows.append(
            {
                "player_id": int(r["player_id"]),
                "season": season,
                "position": POSITION,
                "composite_grade": float(r["grade"]),
                "composite_z": float(r["composite_z"]),
                "percentile": float(r["percentile"]) if not pd.isna(r["percentile"]) else 50.0,
                "confidence": float(r["confidence"]),
                "data_tier": era_tier,
                "qualified": bool(r["qualified"]),
                "role": None,
                "data_tier_reason": era_reason,
                "through_week": through_week,
            }
        )

    conn.execute(_DELETE_SEASON_GRADES, {"season": season, "position": POSITION})
    if grade_rows:
        conn.execute(_INSERT_SEASON_GRADES, grade_rows)

    return len(component_rows), len(grade_rows)
