"""Every Formula: Component weights, shrinkage constants and thresholds.

This file is the only place weights live; ``scripts/sync_weights_to_web.py``
copies them to the web app.

How the numbers were chosen (ADR-0035):

* Weights are hand-set round numbers, picked from a short list of candidate
  Formulas on 2016-2022 and confirmed on 2023-2025. They are not fitted, so
  read them as "about this important", not as measured to two decimals.
* ``*_SHRINKAGE_K`` is measured: the sample at which a stat is half signal,
  half noise. ``k = n (1 - R) / R`` for split-half reliability ``R`` at
  average sample ``n``, over 2016-2022.
* Negative weight means lower is better. Weights are normalized when they
  are combined, so only their ratios matter.
"""

from __future__ import annotations

# ---------------------------------------------------------------------------
# QB v2 (ADR-0013, ADR-0033, ADR-0035)
# ---------------------------------------------------------------------------
# Everything a QB does with the ball: dropbacks (scrambles and sacks
# included) plus designed runs and sneaks. Every rate is adjusted for the
# defense he faced.

QB_COMPONENT_EPA_PER_PLAY: str = "qb_epa_per_play"
QB_COMPONENT_CPOE: str = "qb_cpoe"
QB_COMPONENT_SUCCESS_RATE: str = "qb_success_rate"

QB_V1_WEIGHTS: dict[str, float] = {
    QB_COMPONENT_EPA_PER_PLAY: 0.50,  # overall value
    QB_COMPONENT_CPOE: 0.25,  # accuracy
    QB_COMPONENT_SUCCESS_RATE: 0.10,  # consistency
}

QB_V1_SHRINKAGE_K: dict[str, float] = {
    QB_COMPONENT_EPA_PER_PLAY: 271.0,
    QB_COMPONENT_CPOE: 396.0,
    QB_COMPONENT_SUCCESS_RATE: 216.0,
}

QB_V1_RAW_VALUE_COLS: dict[str, str] = {
    QB_COMPONENT_EPA_PER_PLAY: "epa_per_play_adj",
    QB_COMPONENT_CPOE: "cpoe_adj",
    QB_COMPONENT_SUCCESS_RATE: "success_rate_adj",
}

QB_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    QB_COMPONENT_EPA_PER_PLAY: "n_plays",
    QB_COMPONENT_CPOE: "n_pass_attempts",
    QB_COMPONENT_SUCCESS_RATE: "n_dropbacks",
}

QB_V1_QUALIFIED_MIN_DROPBACKS: int = 200
QB_V1_CONFIDENCE_FULL_DROPBACKS: int = 300


# ---------------------------------------------------------------------------
# RB v2 (ADR-0014, ADR-0033, ADR-0035)
# ---------------------------------------------------------------------------
# Rushing is worth about three quarters, receiving a quarter. Rushing EPA
# and success are adjusted for opponent; yards over expected already
# accounts for the blocking and defenders on each carry.

RB_COMPONENT_RYOE_PER_ATTEMPT: str = "rb_ryoe_per_attempt"
RB_COMPONENT_RUSH_EPA_PER_ATTEMPT: str = "rb_rush_epa_per_attempt"
RB_COMPONENT_RUSH_SUCCESS_RATE: str = "rb_rush_success_rate"
RB_COMPONENT_REC_EPA_PER_TARGET: str = "rb_rec_epa_per_target"
RB_COMPONENT_YAC_OVER_EXPECTED_PER_REC: str = "rb_yac_over_expected_per_rec"
RB_COMPONENT_YARDS_AFTER_CONTACT: str = "rb_yards_after_contact_per_carry"
RB_COMPONENT_FUMBLE_RATE: str = "rb_fumble_rate"

RB_V1_WEIGHTS: dict[str, float] = {
    RB_COMPONENT_RYOE_PER_ATTEMPT: 0.28,
    RB_COMPONENT_RUSH_EPA_PER_ATTEMPT: 0.18,
    RB_COMPONENT_RUSH_SUCCESS_RATE: 0.05,
    RB_COMPONENT_REC_EPA_PER_TARGET: 0.05,
    RB_COMPONENT_YAC_OVER_EXPECTED_PER_REC: 0.28,
    RB_COMPONENT_YARDS_AFTER_CONTACT: 0.10,  # 2018+
    RB_COMPONENT_FUMBLE_RATE: -0.05,
}

RB_V1_SHRINKAGE_K: dict[str, float] = {
    RB_COMPONENT_RYOE_PER_ATTEMPT: 2862.0,
    RB_COMPONENT_RUSH_EPA_PER_ATTEMPT: 302.0,
    RB_COMPONENT_RUSH_SUCCESS_RATE: 257.0,
    RB_COMPONENT_REC_EPA_PER_TARGET: 730.0,
    RB_COMPONENT_YAC_OVER_EXPECTED_PER_REC: 555.0,
    RB_COMPONENT_YARDS_AFTER_CONTACT: 156.0,
    RB_COMPONENT_FUMBLE_RATE: 3421.0,
}

RB_V1_RAW_VALUE_COLS: dict[str, str] = {
    RB_COMPONENT_RYOE_PER_ATTEMPT: "ryoe_per_attempt",
    RB_COMPONENT_RUSH_EPA_PER_ATTEMPT: "rush_epa_per_attempt_adj",
    RB_COMPONENT_RUSH_SUCCESS_RATE: "rush_success_rate_adj",
    RB_COMPONENT_REC_EPA_PER_TARGET: "rec_epa_per_target",
    RB_COMPONENT_YAC_OVER_EXPECTED_PER_REC: "yac_over_expected_per_rec",
    RB_COMPONENT_YARDS_AFTER_CONTACT: "yards_after_contact_per_carry",
    RB_COMPONENT_FUMBLE_RATE: "fumble_rate",
}

RB_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    RB_COMPONENT_RYOE_PER_ATTEMPT: "n_carries",
    RB_COMPONENT_RUSH_EPA_PER_ATTEMPT: "n_carries",
    RB_COMPONENT_RUSH_SUCCESS_RATE: "n_carries",
    RB_COMPONENT_REC_EPA_PER_TARGET: "n_targets",
    RB_COMPONENT_YAC_OVER_EXPECTED_PER_REC: "n_rec_with_xyac",
    RB_COMPONENT_YARDS_AFTER_CONTACT: "n_pfr_carries",
    RB_COMPONENT_FUMBLE_RATE: "n_touches",
}

RB_V1_MIN_TOUCHES_TO_GRADE: int = 30
RB_V1_QUALIFIED_MIN_TOUCHES: int = 120
RB_V1_RUSHING_SUB_MIN_CARRIES: int = 80
RB_V1_RECEIVING_SUB_MIN_TARGETS: int = 40
RB_V1_CONFIDENCE_FULL_TOUCHES: int = 250


# ---------------------------------------------------------------------------
# WR v2 (ADR-0015, ADR-0033, ADR-0035)
# ---------------------------------------------------------------------------
# Earning targets leads because it is the steadiest thing a receiver does
# (split-half reliability 0.8) and quarterbacks throw to whoever gets open.
# Efficiency per target is noisier and leans on the QB. Drop rate was
# removed: with the measured k it moved almost nobody.

WR_COMPONENT_TARGET_EARN_RATE: str = "wr_target_earn_rate"
WR_COMPONENT_SUCCESS_RATE_PER_TARGET: str = "wr_success_rate_per_target"
WR_COMPONENT_REC_EPA_PER_TARGET: str = "wr_rec_epa_per_target"
WR_COMPONENT_YAC_OVER_EXPECTED_PER_REC: str = "wr_yac_over_expected_per_rec"
WR_COMPONENT_SEPARATION: str = "wr_separation"

WR_V1_WEIGHTS: dict[str, float] = {
    WR_COMPONENT_TARGET_EARN_RATE: 0.40,  # share of team targets
    WR_COMPONENT_SUCCESS_RATE_PER_TARGET: 0.20,
    WR_COMPONENT_REC_EPA_PER_TARGET: 0.15,
    WR_COMPONENT_YAC_OVER_EXPECTED_PER_REC: 0.15,
    WR_COMPONENT_SEPARATION: 0.10,
}

WR_V1_SHRINKAGE_K: dict[str, float] = {
    WR_COMPONENT_TARGET_EARN_RATE: 72.0,
    WR_COMPONENT_SUCCESS_RATE_PER_TARGET: 130.0,
    WR_COMPONENT_REC_EPA_PER_TARGET: 374.0,
    WR_COMPONENT_YAC_OVER_EXPECTED_PER_REC: 115.0,
    WR_COMPONENT_SEPARATION: 52.0,
}

WR_V1_RAW_VALUE_COLS: dict[str, str] = {
    WR_COMPONENT_TARGET_EARN_RATE: "target_earn_rate",
    WR_COMPONENT_SUCCESS_RATE_PER_TARGET: "success_rate_per_target_adj",
    WR_COMPONENT_REC_EPA_PER_TARGET: "rec_epa_per_target_adj",
    WR_COMPONENT_YAC_OVER_EXPECTED_PER_REC: "yac_over_expected_per_rec",
    WR_COMPONENT_SEPARATION: "separation",
}

WR_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    WR_COMPONENT_TARGET_EARN_RATE: "n_team_pass_att_active",
    WR_COMPONENT_SUCCESS_RATE_PER_TARGET: "n_targets",
    WR_COMPONENT_REC_EPA_PER_TARGET: "n_targets",
    WR_COMPONENT_YAC_OVER_EXPECTED_PER_REC: "n_rec_with_xyac",
    WR_COMPONENT_SEPARATION: "n_targets",
}

WR_V1_MIN_TARGETS_TO_GRADE: int = 20
WR_V1_QUALIFIED_MIN_TARGETS: int = 50
WR_V1_CONFIDENCE_FULL_TARGETS: int = 100


# ---------------------------------------------------------------------------
# TE v2 (ADR-0016, ADR-0033, ADR-0035)
# ---------------------------------------------------------------------------
# Receiving only: there is no public blocking data. Same idea as WR, with
# earning targets worth less because many tight ends stay in to block.

TE_COMPONENT_TARGET_EARN_RATE: str = "te_target_earn_rate"
TE_COMPONENT_REC_EPA_PER_TARGET: str = "te_rec_epa_per_target"
TE_COMPONENT_YAC_OVER_EXPECTED_PER_REC: str = "te_yac_over_expected_per_rec"
TE_COMPONENT_SUCCESS_RATE_PER_TARGET: str = "te_success_rate_per_target"
TE_COMPONENT_SEPARATION: str = "te_separation"
TE_COMPONENT_DROP_RATE: str = "te_drop_rate"

TE_V1_WEIGHTS: dict[str, float] = {
    TE_COMPONENT_TARGET_EARN_RATE: 0.25,  # share of team targets
    TE_COMPONENT_REC_EPA_PER_TARGET: 0.25,
    TE_COMPONENT_YAC_OVER_EXPECTED_PER_REC: 0.22,
    TE_COMPONENT_SUCCESS_RATE_PER_TARGET: 0.16,
    TE_COMPONENT_SEPARATION: 0.07,
    TE_COMPONENT_DROP_RATE: -0.05,  # 2022+
}

TE_V1_SHRINKAGE_K: dict[str, float] = {
    TE_COMPONENT_TARGET_EARN_RATE: 66.0,
    TE_COMPONENT_REC_EPA_PER_TARGET: 276.0,
    TE_COMPONENT_YAC_OVER_EXPECTED_PER_REC: 73.0,
    TE_COMPONENT_SUCCESS_RATE_PER_TARGET: 224.0,
    TE_COMPONENT_SEPARATION: 100.0,
    TE_COMPONENT_DROP_RATE: 12.0,
}

TE_V1_RAW_VALUE_COLS: dict[str, str] = {
    TE_COMPONENT_TARGET_EARN_RATE: "target_earn_rate",
    TE_COMPONENT_REC_EPA_PER_TARGET: "rec_epa_per_target_adj",
    TE_COMPONENT_YAC_OVER_EXPECTED_PER_REC: "yac_over_expected_per_rec",
    TE_COMPONENT_SUCCESS_RATE_PER_TARGET: "success_rate_per_target_adj",
    TE_COMPONENT_SEPARATION: "separation",
    TE_COMPONENT_DROP_RATE: "drop_rate",
}

TE_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    TE_COMPONENT_TARGET_EARN_RATE: "n_team_pass_att_active",
    TE_COMPONENT_REC_EPA_PER_TARGET: "n_targets",
    TE_COMPONENT_YAC_OVER_EXPECTED_PER_REC: "n_rec_with_xyac",
    TE_COMPONENT_SUCCESS_RATE_PER_TARGET: "n_targets",
    TE_COMPONENT_SEPARATION: "n_targets",
    TE_COMPONENT_DROP_RATE: "n_catchable_balls",
}

# Blocking tight ends aren't judged on earning targets.
TE_V1_BLOCKING_WEIGHTS: dict[str, float] = {
    name: weight for name, weight in TE_V1_WEIGHTS.items() if name != TE_COMPONENT_TARGET_EARN_RATE
}

TE_ROLE_RECEIVING: str = "receiving_te"
TE_ROLE_BALANCED: str = "balanced_te"
TE_ROLE_BLOCKING: str = "blocking_te"

TE_TIER_REASON_ROLE_BLOCKING: str = "role_blocking_te"
TE_TIER_REASON_ERA_AND_ROLE: str = "era_and_role"

TE_V1_MIN_TARGETS_TO_GRADE: int = 15
TE_V1_QUALIFIED_MIN_TARGETS: int = 40
TE_V1_CONFIDENCE_FULL_TARGETS: int = 70

# Targets per offensive snap: receiving above RECEIVING, blocking below
# BALANCED_LO (given enough snaps), balanced between.
TE_V1_TARGET_RATE_RECEIVING: float = 0.10
TE_V1_TARGET_RATE_BALANCED_LO: float = 0.05
TE_V1_MIN_SNAPS_FOR_BLOCKING_LABEL: int = 200


# ---------------------------------------------------------------------------
# CB v3 (ADR-0018, ADR-0035, ADR-0036)
# ---------------------------------------------------------------------------
# Coverage cost is measured per snap, not per target, so a corner who isn't
# thrown at gets credit for it. Passes defended already count interceptions.
# Tackles don't count: a corner piles them up by giving up catches.

CB_COMPONENT_ADJ_YARDS_ALLOWED: str = "cb_adj_yards_allowed_per_snap"
CB_COMPONENT_PASSES_DEFENDED: str = "cb_passes_defended_per_snap"
CB_COMPONENT_TARGET_RATE: str = "cb_target_rate"
CB_COMPONENT_MISSED_TACKLE_RATE: str = "cb_missed_tackle_rate"
CB_COMPONENT_SNAP_SHARE: str = "cb_snap_share"

CB_V1_WEIGHTS: dict[str, float] = {
    CB_COMPONENT_ADJ_YARDS_ALLOWED: -0.45,  # yards + 20/TD - 45/INT
    CB_COMPONENT_PASSES_DEFENDED: 0.20,
    CB_COMPONENT_SNAP_SHARE: 0.20,
    CB_COMPONENT_TARGET_RATE: -0.05,  # targets per snap
    CB_COMPONENT_MISSED_TACKLE_RATE: -0.10,
}

CB_V1_SHRINKAGE_K: dict[str, float] = {
    CB_COMPONENT_ADJ_YARDS_ALLOWED: 1670.0,
    CB_COMPONENT_PASSES_DEFENDED: 3745.0,
    CB_COMPONENT_TARGET_RATE: 869.0,
    CB_COMPONENT_MISSED_TACKLE_RATE: 224.0,
    CB_COMPONENT_SNAP_SHARE: 117.0,
}

CB_V1_RAW_VALUE_COLS: dict[str, str] = {
    CB_COMPONENT_ADJ_YARDS_ALLOWED: "adj_yards_per_snap",
    CB_COMPONENT_PASSES_DEFENDED: "passes_defended_per_snap",
    CB_COMPONENT_TARGET_RATE: "target_rate",
    CB_COMPONENT_MISSED_TACKLE_RATE: "missed_tackle_rate",
    CB_COMPONENT_SNAP_SHARE: "snap_share",
}

CB_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    CB_COMPONENT_ADJ_YARDS_ALLOWED: "snaps_defense",
    CB_COMPONENT_PASSES_DEFENDED: "snaps_defense",
    CB_COMPONENT_TARGET_RATE: "snaps_defense",
    CB_COMPONENT_MISSED_TACKLE_RATE: "tackle_attempts",
    CB_COMPONENT_SNAP_SHARE: "team_snaps",
}

CB_V1_MIN_TARGETS_TO_GRADE: int = 25
CB_V1_QUALIFIED_MIN_TARGETS: int = 30
CB_V1_CONFIDENCE_FULL_TARGETS: int = 60

CB_ROLE_OUTSIDE: str = "outside_cb"
CB_ROLE_SLOT:    str = "slot_cb"
CB_ROLE_HYBRID:  str = "hybrid_cb"

# Share of snaps in the slot: below LO is outside, above HI is slot.
CB_V1_SLOT_LO: float = 0.35
CB_V1_SLOT_HI: float = 0.65


# ---------------------------------------------------------------------------
# S v3 (ADR-0019, ADR-0035, ADR-0036)
# ---------------------------------------------------------------------------
# Safeties cover, tackle and blitz, so the Formula spreads out. Public data
# can't see deep-zone range, which is the hardest part of the job.

S_COMPONENT_ADJ_YARDS_ALLOWED: str = "s_adj_yards_allowed_per_snap"
S_COMPONENT_PASSES_DEFENDED: str = "s_passes_defended_per_snap"
S_COMPONENT_MISSED_TACKLE_RATE: str = "s_missed_tackle_rate"
S_COMPONENT_PRESSURE_RATE: str = "s_pressure_rate"
S_COMPONENT_STOP_RATE: str = "s_stop_rate"
S_COMPONENT_SNAP_SHARE: str = "s_snap_share"

S_V1_WEIGHTS: dict[str, float] = {
    S_COMPONENT_ADJ_YARDS_ALLOWED: -0.30,  # yards + 20/TD - 45/INT
    S_COMPONENT_STOP_RATE: 0.15,  # tackles that cost the offense, per snap
    S_COMPONENT_PASSES_DEFENDED: 0.15,
    S_COMPONENT_PRESSURE_RATE: 0.15,
    S_COMPONENT_SNAP_SHARE: 0.15,
    S_COMPONENT_MISSED_TACKLE_RATE: -0.10,
}

S_V1_SHRINKAGE_K: dict[str, float] = {
    S_COMPONENT_ADJ_YARDS_ALLOWED: 2927.0,
    S_COMPONENT_PASSES_DEFENDED: 10641.0,
    S_COMPONENT_MISSED_TACKLE_RATE: 230.0,
    S_COMPONENT_PRESSURE_RATE: 436.0,
    S_COMPONENT_STOP_RATE: 331.0,
    S_COMPONENT_SNAP_SHARE: 69.0,
}

S_V1_RAW_VALUE_COLS: dict[str, str] = {
    S_COMPONENT_ADJ_YARDS_ALLOWED: "adj_yards_per_snap",
    S_COMPONENT_PASSES_DEFENDED: "passes_defended_per_snap",
    S_COMPONENT_MISSED_TACKLE_RATE: "missed_tackle_rate",
    S_COMPONENT_PRESSURE_RATE: "pressure_rate",
    S_COMPONENT_STOP_RATE: "stop_rate",
    S_COMPONENT_SNAP_SHARE: "snap_share",
}

S_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    S_COMPONENT_ADJ_YARDS_ALLOWED: "snaps_defense",
    S_COMPONENT_PASSES_DEFENDED: "snaps_defense",
    S_COMPONENT_MISSED_TACKLE_RATE: "tackle_attempts",
    S_COMPONENT_PRESSURE_RATE: "snaps_defense",
    S_COMPONENT_STOP_RATE: "snaps_defense",
    S_COMPONENT_SNAP_SHARE: "team_snaps",
}

S_V1_MIN_SNAPS_TO_GRADE: int = 200
S_V1_QUALIFIED_MIN_SNAPS: int = 400
S_V1_CONFIDENCE_FULL_SNAPS: int = 700


# ---------------------------------------------------------------------------
# EDGE v2 (ADR-0020, ADR-0032, ADR-0035)
# ---------------------------------------------------------------------------
# Pressure leads because it is far steadier than sacks. The cohort includes
# stand-up rushers listed at linebacker, chosen by role (ADR-0032).

EDGE_COMPONENT_PRESSURE_RATE: str = "edge_pressure_rate"
EDGE_COMPONENT_SACK_RATE: str = "edge_sack_rate"
EDGE_COMPONENT_TFL_RATE: str = "edge_tfl_rate"
EDGE_COMPONENT_TACKLES_PER_SNAP: str = "edge_tackles_per_snap"
EDGE_COMPONENT_MISSED_TACKLE_RATE: str = "edge_missed_tackle_rate"

EDGE_V1_WEIGHTS: dict[str, float] = {
    EDGE_COMPONENT_PRESSURE_RATE: 0.50,
    EDGE_COMPONENT_SACK_RATE: 0.20,
    EDGE_COMPONENT_TFL_RATE: 0.15,
    EDGE_COMPONENT_TACKLES_PER_SNAP: 0.10,
    EDGE_COMPONENT_MISSED_TACKLE_RATE: -0.05,
}

EDGE_V1_SHRINKAGE_K: dict[str, float] = {
    EDGE_COMPONENT_PRESSURE_RATE: 443.0,
    EDGE_COMPONENT_SACK_RATE: 798.0,
    EDGE_COMPONENT_TFL_RATE: 1104.0,
    EDGE_COMPONENT_TACKLES_PER_SNAP: 477.0,
    EDGE_COMPONENT_MISSED_TACKLE_RATE: 82.0,
}

EDGE_V1_RAW_VALUE_COLS: dict[str, str] = {
    EDGE_COMPONENT_PRESSURE_RATE: "pressure_rate",
    EDGE_COMPONENT_SACK_RATE: "sack_rate",
    EDGE_COMPONENT_TFL_RATE: "tfl_rate",
    EDGE_COMPONENT_TACKLES_PER_SNAP: "tackles_per_snap",
    EDGE_COMPONENT_MISSED_TACKLE_RATE: "missed_tackle_rate",
}

EDGE_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    EDGE_COMPONENT_PRESSURE_RATE: "snaps_defense",
    EDGE_COMPONENT_SACK_RATE: "snaps_defense",
    EDGE_COMPONENT_TFL_RATE: "snaps_defense",
    EDGE_COMPONENT_TACKLES_PER_SNAP: "snaps_defense",
    EDGE_COMPONENT_MISSED_TACKLE_RATE: "tackle_attempts",
}

EDGE_V1_MIN_SNAPS_TO_GRADE: int = 200
EDGE_V1_QUALIFIED_MIN_SNAPS: int = 400
EDGE_V1_CONFIDENCE_FULL_SNAPS: int = 700


# ---------------------------------------------------------------------------
# iDL v2 (ADR-0021, ADR-0035)
# ---------------------------------------------------------------------------
# Pressure leads; run stops count more than on the edge. Double teams and
# gap control don't show up in public data.

IDL_COMPONENT_PRESSURE_RATE: str = "idl_pressure_rate"
IDL_COMPONENT_TFL_RATE: str = "idl_tfl_rate"
IDL_COMPONENT_SACK_RATE: str = "idl_sack_rate"
IDL_COMPONENT_TACKLES_PER_SNAP: str = "idl_tackles_per_snap"
IDL_COMPONENT_MISSED_TACKLE_RATE: str = "idl_missed_tackle_rate"

IDL_V1_WEIGHTS: dict[str, float] = {
    IDL_COMPONENT_PRESSURE_RATE: 0.45,
    IDL_COMPONENT_TFL_RATE: 0.20,
    IDL_COMPONENT_SACK_RATE: 0.15,
    IDL_COMPONENT_TACKLES_PER_SNAP: 0.15,
    IDL_COMPONENT_MISSED_TACKLE_RATE: -0.05,
}

IDL_V1_SHRINKAGE_K: dict[str, float] = {
    IDL_COMPONENT_PRESSURE_RATE: 245.0,
    IDL_COMPONENT_TFL_RATE: 1018.0,
    IDL_COMPONENT_SACK_RATE: 806.0,
    IDL_COMPONENT_TACKLES_PER_SNAP: 531.0,
    IDL_COMPONENT_MISSED_TACKLE_RATE: 503.0,
}

IDL_V1_RAW_VALUE_COLS: dict[str, str] = {
    IDL_COMPONENT_PRESSURE_RATE: "pressure_rate",
    IDL_COMPONENT_TFL_RATE: "tfl_rate",
    IDL_COMPONENT_SACK_RATE: "sack_rate",
    IDL_COMPONENT_TACKLES_PER_SNAP: "tackles_per_snap",
    IDL_COMPONENT_MISSED_TACKLE_RATE: "missed_tackle_rate",
}

IDL_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    IDL_COMPONENT_PRESSURE_RATE: "snaps_defense",
    IDL_COMPONENT_TFL_RATE: "snaps_defense",
    IDL_COMPONENT_SACK_RATE: "snaps_defense",
    IDL_COMPONENT_TACKLES_PER_SNAP: "snaps_defense",
    IDL_COMPONENT_MISSED_TACKLE_RATE: "tackle_attempts",
}

IDL_V1_MIN_SNAPS_TO_GRADE: int = 200
IDL_V1_QUALIFIED_MIN_SNAPS: int = 400
IDL_V1_CONFIDENCE_FULL_SNAPS: int = 700


# ---------------------------------------------------------------------------
# LB v3 (ADR-0022, ADR-0032, ADR-0035, ADR-0036)
# ---------------------------------------------------------------------------
# Off-ball linebackers: stops, coverage, blitzing and staying on the field.

LB_COMPONENT_TACKLE_RATE: str = "lb_tackle_rate"
LB_COMPONENT_RUN_STOP_RATE: str = "lb_run_stop_rate"
LB_COMPONENT_PASS_STOP_RATE: str = "lb_pass_stop_rate"
LB_COMPONENT_SNAP_SHARE: str = "lb_snap_share"
LB_COMPONENT_ADJ_YARDS_ALLOWED: str = "lb_adj_yards_allowed_per_snap"
LB_COMPONENT_MISSED_TACKLE_RATE: str = "lb_missed_tackle_rate"
LB_COMPONENT_PRESSURE_RATE: str = "lb_pressure_rate"
LB_COMPONENT_PASSES_DEFENDED: str = "lb_passes_defended_per_snap"

LB_V1_WEIGHTS: dict[str, float] = {
    LB_COMPONENT_ADJ_YARDS_ALLOWED: -0.20,  # yards + 20/TD - 45/INT
    LB_COMPONENT_SNAP_SHARE: 0.20,
    LB_COMPONENT_RUN_STOP_RATE: 0.15,  # tackles that cost the offense, per snap
    LB_COMPONENT_PASSES_DEFENDED: 0.15,
    LB_COMPONENT_PASS_STOP_RATE: 0.10,
    LB_COMPONENT_TACKLE_RATE: 0.10,  # all tackles per snap
    LB_COMPONENT_PRESSURE_RATE: 0.10,
    LB_COMPONENT_MISSED_TACKLE_RATE: -0.10,
}

LB_V1_SHRINKAGE_K: dict[str, float] = {
    LB_COMPONENT_TACKLE_RATE: 350.0,
    LB_COMPONENT_RUN_STOP_RATE: 935.0,
    LB_COMPONENT_PASS_STOP_RATE: 1284.0,
    LB_COMPONENT_SNAP_SHARE: 94.0,
    LB_COMPONENT_ADJ_YARDS_ALLOWED: 1733.0,
    LB_COMPONENT_MISSED_TACKLE_RATE: 152.0,
    LB_COMPONENT_PRESSURE_RATE: 347.0,
    LB_COMPONENT_PASSES_DEFENDED: 3951.0,
}

LB_V1_RAW_VALUE_COLS: dict[str, str] = {
    LB_COMPONENT_TACKLE_RATE: "tackle_rate",
    LB_COMPONENT_RUN_STOP_RATE: "run_stop_rate",
    LB_COMPONENT_PASS_STOP_RATE: "pass_stop_rate",
    LB_COMPONENT_SNAP_SHARE: "snap_share",
    LB_COMPONENT_ADJ_YARDS_ALLOWED: "adj_yards_per_snap",
    LB_COMPONENT_MISSED_TACKLE_RATE: "missed_tackle_rate",
    LB_COMPONENT_PRESSURE_RATE: "pressure_rate",
    LB_COMPONENT_PASSES_DEFENDED: "passes_defended_per_snap",
}

LB_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    LB_COMPONENT_TACKLE_RATE: "snaps_defense",
    LB_COMPONENT_RUN_STOP_RATE: "snaps_defense",
    LB_COMPONENT_PASS_STOP_RATE: "snaps_defense",
    LB_COMPONENT_SNAP_SHARE: "team_snaps",
    LB_COMPONENT_ADJ_YARDS_ALLOWED: "snaps_defense",
    LB_COMPONENT_MISSED_TACKLE_RATE: "tackle_attempts",
    LB_COMPONENT_PRESSURE_RATE: "snaps_defense",
    LB_COMPONENT_PASSES_DEFENDED: "snaps_defense",
}

# Qualified takes more snaps than elsewhere: part-time run stuffers and
# nickel linebackers post per-snap rates every-down players can't match.
LB_V1_MIN_SNAPS_TO_GRADE: int = 200
LB_V1_QUALIFIED_MIN_SNAPS: int = 600
LB_V1_CONFIDENCE_FULL_SNAPS: int = 900


# ---------------------------------------------------------------------------
# K v1.1 (ADR-0023, revised 2026-05-14 same-day via FGOE design correction).
# ---------------------------------------------------------------------------
# Placekicker grading. Scope: FG accuracy + XP accuracy.
# Kickoffs intentionally excluded — 2024 dynamic kickoff rule change broke
# continuity of touchback/return rates.
#
# Data source: kicker_stats (ingested from nflvs_player_stats, season totals).
# Coverage: 2016+.
#
# v1 → v1.1 (same-day correction): the v1 formula used raw make-rate metrics
# (fg_pct, fg_pct_40_plus, pat_pct, fg_long), which actively PUNISHED kickers
# for attempting risky long FGs — a 60-yard miss hurt fg_pct identically to a
# 30-yard miss. A kicker whose coach never let them try past 45 looked better
# than a kicker who attempted (and made some) 60-yarders.
#
# v1.1 replaces this with a single principled metric:
#   k_fg_over_expected_per_att
#
# Computed per kicker per season:
#   expected_makes = sum over distance buckets of (attempts_b × baseline_b)
#                  + pat_att × baseline_xp
#   total_makes    = fg_made + pat_made
#   fgoe           = total_makes − expected_makes
#   fgoe_per_att   = fgoe / (fg_att + pat_att)
#
# League baselines (K_V1_1_BASELINES below) come from kicker_stats 2016-2024.
#
# Math automatically rewards making hard kicks heavily (60-yard make = +0.60
# over expected) and penalizes missing easy kicks heavily (XP miss = -0.94
# over expected). Risk-asymmetric by construction — no extra weighting needed.
#
# Single-component formula (weight 1.0). The audit log shows raw FG%, FG% 40+,
# fg_long, pat_pct (standalone), fg_pct_short, fg_pct_50_plus, gwfg_pct, and
# fg_att_per_game were all considered and rejected — either subsumed by FGOE
# or pure noise. See docs/grading/audits/2026-05-14-exhaustive-k.md.
# ---------------------------------------------------------------------------

K_COMPONENT_FGOE_PER_ATT: str = "k_fg_over_expected_per_att"

K_V1_WEIGHTS: dict[str, float] = {
    K_COMPONENT_FGOE_PER_ATT: 1.0,
}

K_V1_SHRINKAGE_K: dict[str, float] = {
    # 15 attempts of pseudo-sample — kickers with low workload are shrunk
    # toward the league mean (FGOE = 0).
    K_COMPONENT_FGOE_PER_ATT: 15.0,
}

K_V1_RAW_VALUE_COLS: dict[str, str] = {
    K_COMPONENT_FGOE_PER_ATT: "fgoe_per_att",
}

K_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    K_COMPONENT_FGOE_PER_ATT: "total_att",  # fg_att + pat_att
}

# League baselines used to compute expected FG makes by distance.
# Computed from kicker_stats 2016-2024 (n_att shown). Frozen as constants
# so grades are reproducible season-to-season without recomputing the
# baseline (era-fixed yardstick).
K_V1_1_BASELINES: dict[str, float] = {
    "fg_0_19":  1.0000,   # n=42
    "fg_20_29": 0.9838,   # n=2093
    "fg_30_39": 0.9362,   # n=2587
    "fg_40_49": 0.7956,   # n=2662
    "fg_50_59": 0.6903,   # n=1563
    "fg_60_plus": 0.4000, # n=65
    "xp":       0.9431,   # n=10941 (post-2015)
}

# Qualification thresholds — FG-attempt based.
K_V1_MIN_FG_ATT_TO_GRADE: int = 10        # rookie / mid-season callup floor
K_V1_QUALIFIED_MIN_FG_ATT: int = 20       # main leaderboard threshold
K_V1_CONFIDENCE_FULL_FG_ATT: int = 30     # full confidence (career-year starter)


# ---------------------------------------------------------------------------
# P v1.1 (ADR-0024, revised 2026-05-14 same-day — blocked_rate removed).
# ---------------------------------------------------------------------------
# Punter grading. Scope: distance + return prevention + placement.
# Hangtime intentionally excluded — not in nflverse data.
#
# Data source: punter_stats (aggregated from pbp punt_attempt rows by
# punter_player_id). Coverage: 2016+.
#
# v1 → v1.1 (same-day): removed `p_blocked_rate` (-0.05) from the formula.
# The audit had already shown blocked_rate was near-zero on both YoY (-0.046)
# and validity (-0.046) — it was kept at small weight on "punter conceptually
# owns the play" grounds. v1.1 drops it: most blocks are snap/protection
# failures rather than punter skill, and the event is so rare (1-2 per
# punter per season) that the small negative weight was punishing punters
# for their teammates' mistakes without measuring real punter skill.
# Block% remains visible on the leaderboard as a CONTEXT column (pulled
# directly from punter_stats raw counts) but is not scored.
#
# Audit findings (see audits/2026-05-14-exhaustive-p.md):
# Unlike K (where FGOE per attempt cleanly dominated all alternatives),
# the EPA-per-punt over-expected metric did NOT dominate raw rate metrics
# for P. EPA at the punt level mixes punter skill with opponent quality,
# field position, and game state — diluting the punter-skill signal.
#
# Best individual signals from audit:
#   - p_net_avg:        YoY +0.355 (best YoY), validity +0.166 (2nd best)
#   - p_inside_20_rate: YoY +0.168, validity +0.188 (best)
#   - p_epa_per_punt:   YoY +0.269, validity +0.163 (didn't dominate)
#
# Weight breakdown (sum |abs| = 0.85):
#   p_net_avg (65%):        primary distance + return prevention signal
#   p_inside_20_rate (35%): placement skill (orthogonal to net)
#
# Rejected from v1.1 (in addition to v1's audit log):
#   p_blocked_rate: removed per "blocks are not punter skill" framing.
# ---------------------------------------------------------------------------

P_COMPONENT_NET_AVG: str = "p_net_avg"
P_COMPONENT_INSIDE_20_RATE: str = "p_inside_20_rate"

P_V1_WEIGHTS: dict[str, float] = {
    P_COMPONENT_NET_AVG:        0.55,
    P_COMPONENT_INSIDE_20_RATE: 0.30,
}

P_V1_SHRINKAGE_K: dict[str, float] = {
    # Light shrinkage for net_avg — starters have 50-80 punts.
    P_COMPONENT_NET_AVG:        10.0,
    # Inside-20 is bucketed (~30% league-wide); moderate shrinkage.
    P_COMPONENT_INSIDE_20_RATE: 15.0,
}

P_V1_RAW_VALUE_COLS: dict[str, str] = {
    P_COMPONENT_NET_AVG:        "net_avg",
    P_COMPONENT_INSIDE_20_RATE: "inside_20_rate",
}

P_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    P_COMPONENT_NET_AVG:        "punts",
    P_COMPONENT_INSIDE_20_RATE: "punts",
}

# Qualification thresholds — punt-count based.
P_V1_MIN_PUNTS_TO_GRADE: int = 25         # rookie / mid-season callup floor
P_V1_QUALIFIED_MIN_PUNTS: int = 40        # main leaderboard threshold
P_V1_CONFIDENCE_FULL_PUNTS: int = 60      # full confidence (career-year starter)


# ---------------------------------------------------------------------------
# OL v1 (ADR-0025, 2026-05-14, audit-first design — TEAM-LEVEL grading).
# ---------------------------------------------------------------------------
# Offensive line is graded as a UNIT per (team_id, season), not per-player.
# nflverse data does not attribute pressures, sacks, or run-blocking lanes to
# specific OL players. Without paid PFF data, individual OL grading is not
# computable. Instead we grade the OL UNIT — which is how analysts and
# coaches actually discuss OL ("Eagles OL was elite in 2024").
#
# Storage: dedicated team_ol_stats / team_ol_components / team_ol_grades
# tables (migration 0018). Player-grading tables are not touched.
#
# Audit findings (2026-05-14, see audits/2026-05-14-exhaustive-ol.md):
# 13 candidates scored. Two clear winners with both YoY ≈ +0.42 and clean
# audit verdicts:
#   - yards_before_contact_per_carry: isolates OL run-blocking from RB
#       after-contact value. Best pure-OL run signal.
#   - pressure_proxy_per_dropback: (sacks + qb_hits) / dropbacks.
#       Comprehensive pass-block signal; sacks-only and hits-only are
#       subsumed (max_r ≈ 0.86–0.96 with this).
#
# Rejected: rush_yards/EPA/success/explosive (all mix OL with RB/scheme),
# stuff_rate (independent but YoY +0.219), false_start/holding/penalty rate
# (all YoY < 0.20 — noise). Penalties are real OL responsibility but the
# YoY signal isn't there at the team-season grain (likely roster turnover).
#
# Validity gate intentionally skipped per the locked plan — there is no
# "All-Pro OL unit" award and the per-team Pro Bowl OL count proxy is too
# noisy to use as a hard gate. See ADR-0025 for the rationale.
#
# Weight breakdown (sum |abs| = 0.90, 50/50 run/pass split):
#   ol_yards_before_contact_per_carry (50%): primary run-block signal
#   ol_pressure_proxy_per_dropback (-50%): primary pass-block signal
# ---------------------------------------------------------------------------

OL_COMPONENT_YBC_PER_CARRY: str = "ol_yards_before_contact_per_carry"
OL_COMPONENT_PRESSURE_PROXY: str = "ol_pressure_proxy_per_dropback"

OL_V1_WEIGHTS: dict[str, float] = {
    OL_COMPONENT_YBC_PER_CARRY:    0.45,
    OL_COMPONENT_PRESSURE_PROXY:  -0.45,
}

OL_V1_SHRINKAGE_K: dict[str, float] = {
    # Light shrinkage — every team has 400-550 rushes / 500-700 dropbacks
    # per season, so the per-play rate stabilizes quickly. We just want to
    # bound noise from a low-volume team-season.
    OL_COMPONENT_YBC_PER_CARRY:   30.0,   # in carries
    OL_COMPONENT_PRESSURE_PROXY:  40.0,   # in dropbacks
}

OL_V1_RAW_VALUE_COLS: dict[str, str] = {
    OL_COMPONENT_YBC_PER_CARRY:    "ybc_per_carry",
    OL_COMPONENT_PRESSURE_PROXY:   "pressure_proxy_per_dropback",
}

OL_V1_SAMPLE_SIZE_COLS: dict[str, str] = {
    OL_COMPONENT_YBC_PER_CARRY:    "rushes",
    OL_COMPONENT_PRESSURE_PROXY:   "dropbacks",
}

# Qualification: every team that played a season counts (32/season).
# We don't use a "min plays" gate the way per-player positions do because
# all teams have full-season volume.
OL_V1_QUALIFIED: bool = True

# Rushes + dropbacks for a full season (teams run ~1,030-1,110). Used for a
# Provisional season's confidence; a completed season has confidence 1.0.
OL_V1_CONFIDENCE_FULL_PLAYS: int = 1000


# ---------------------------------------------------------------------------
# Team v1 overall grading — ADR-0026
#
# Position weights within each phase, and phase weights into the overall.
# All derived empirically — see docs/grading/audits/2026-05-25-team-weights.md
# for the audit (ridge regression of team success on snap-weighted per-
# position grades + cap-allocation cross-check).
# ---------------------------------------------------------------------------

TEAM_V1_OFFENSE_WEIGHTS: dict[str, float] = {
    "QB": 0.45,
    "OL": 0.25,
    "WR": 0.13,
    "RB": 0.09,
    "TE": 0.08,
}

TEAM_V1_DEFENSE_WEIGHTS: dict[str, float] = {
    "EDGE": 0.24,
    "CB":   0.24,
    "LB":   0.22,
    "S":    0.20,
    "iDL":  0.10,
}

TEAM_V1_ST_WEIGHTS: dict[str, float] = {
    "K": 0.52,
    "P": 0.48,
}

TEAM_V1_PHASE_WEIGHTS: dict[str, float] = {
    "offense": 0.55,
    "defense": 0.40,
    "st":      0.05,
}

# How much of the offense and defense grades is team results (expected points
# per play, adjusted for opponents) instead of player grades (ADR-0037).
TEAM_V2_RESULTS_SHARE: float = 0.50
