"""SQL fragments for the standard grading filters.

Kept in one place so every position's feature extraction uses the same
definition of "a countable play" and "garbage time". See ADR-0013.

Usage:
    from nfl_grades.grading.filters import GARBAGE_TIME_SQL, QB_DROPBACK_FILTER_SQL

    query = f"SELECT ... FROM plays WHERE {QB_DROPBACK_FILTER_SQL}"
"""

from __future__ import annotations

# ADR-0013 garbage-time rule. Using the raw columns from the plays
# table (qtr, score_differential, game_seconds_remaining) rather than
# nflverse's win_probability because that model is aggressive about
# locking in late-game outcomes.
GARBAGE_TIME_SQL = """(
       (qtr >= 4 AND ABS(score_differential) > 21)
    OR (qtr  = 4 AND game_seconds_remaining < 300
                 AND ABS(score_differential) > 14)
)"""

# Odd or even weeks only, for the evaluation harness's split-half panels.
# Binds ``:week_parity``: NULL keeps every week, 1 odd weeks, 0 even weeks.
WEEK_PARITY_SQL = """(
       CAST(:week_parity AS INTEGER) IS NULL
    OR MOD(week, 2) = CAST(:week_parity AS INTEGER)
)"""

# The QB who dropped back. nflverse leaves passer_player_id null on
# scrambles and credits the QB as the rusher instead.
QB_DROPBACK_PLAYER_SQL = "COALESCE(passer_player_id, rusher_player_id)"

# Plays to include in the QB v1 grade. One row per dropback (pass, sack
# or scramble) in REG season, excluding aborted snaps, 2-pt conversions,
# and garbage time.
QB_DROPBACK_FILTER_SQL = f"""
    season_type = 'REG'
    AND qb_dropback = TRUE
    AND (aborted_play IS NULL OR aborted_play = FALSE)
    AND (two_point_attempt IS NULL OR two_point_attempt = FALSE)
    AND {QB_DROPBACK_PLAYER_SQL} IS NOT NULL
    AND NOT {GARBAGE_TIME_SQL}
""".strip()

# ADR-0014 RB v1 filters.
#
# Rushing plays that count toward an RB's rushing components. Scrambles
# and kneels are excluded — scrambles belong to the QB, kneels to clock
# management rather than RB skill.
RB_RUSH_FILTER_SQL = f"""
    season_type = 'REG'
    AND rush_attempt = TRUE
    AND rusher_player_id IS NOT NULL
    AND (qb_kneel IS NULL OR qb_kneel = FALSE)
    AND (qb_scramble IS NULL OR qb_scramble = FALSE)
    AND (two_point_attempt IS NULL OR two_point_attempt = FALSE)
    AND NOT {GARBAGE_TIME_SQL}
""".strip()

# Receiving plays that count toward an RB's receiving components. We
# look at all targets (not just completions); incompletions + catches
# are needed to compute catch % and EPA/target.
RB_REC_FILTER_SQL = f"""
    season_type = 'REG'
    AND pass_attempt = TRUE
    AND receiver_player_id IS NOT NULL
    AND (two_point_attempt IS NULL OR two_point_attempt = FALSE)
    AND NOT {GARBAGE_TIME_SQL}
""".strip()

# Designed quarterback runs: called runs and sneaks. Kneels, scrambles
# (already dropbacks) and botched snaps don't count.
QB_DESIGNED_RUN_FILTER_SQL = f"""
    {RB_RUSH_FILTER_SQL}
    AND (aborted_play IS NULL OR aborted_play = FALSE)
    AND rusher_player_id IN (SELECT gsis_id FROM players WHERE position = 'QB')
""".strip()

# An LB-listed defender who is really a stand-up edge rusher (ADR-0032).
# Expects a ``target_rate`` expression (targets per defensive snap) and a
# ``pff`` column expression. Rarely covering is necessary for both rules;
# PFF's career code settles it, and players without one (mostly rookies)
# need a stricter coverage rate.
EDGE_MAX_TARGET_RATE = 0.035
EDGE_MAX_TARGET_RATE_NO_PFF = 0.03


def lb_is_edge_sql(target_rate: str, pff: str) -> str:
    """SQL condition: true or false, never null."""
    return f"""(
        ({target_rate}) < {EDGE_MAX_TARGET_RATE}
        AND (
            {pff} IS NOT DISTINCT FROM 'ED'
            OR ({pff} IS NULL AND ({target_rate}) < {EDGE_MAX_TARGET_RATE_NO_PFF})
        )
    )"""
