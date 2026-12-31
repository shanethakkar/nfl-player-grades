"""Regrade every past season after a Formula change.

    nflgrades restate --first 2016 --last 2025

Refills the inputs recent Formula changes added or fixed, then regrades each
season in order: a Rating uses the three seasons before it, and Provisional
grades use the spread of completed ones. Each season is one transaction, so
a failed run can simply be started again.
"""

from __future__ import annotations

import logging

logger = logging.getLogger(__name__)


def run(first: int, last: int, *, refresh: bool = False) -> list[int]:
    from nfl_grades.ingest import (
        defensive_stops,
        pfr,
        pfr_dl,
        pfr_lb,
        pfr_rush,
        pfr_safety,
        punter,
        rosters,
        snap_counts,
        team_ol,
    )
    from nfl_grades.weekly import grade_season

    rosters.backfill_pff_positions(refresh=refresh)
    seasons = list(range(first, last + 1))
    for season in seasons:
        logger.info("restate %d", season)
        snap_counts.run(season, refresh=refresh)
        punter.run(season, refresh=refresh)
        if season >= pfr.PFR_DEF_COVERAGE_MIN_SEASON:
            pfr.run(season, refresh=refresh)
            pfr_safety.run(season, refresh=refresh)
            pfr_dl.run(season, refresh=refresh)
            pfr_lb.run(season, refresh=refresh)
            pfr_rush.run(season, refresh=refresh)
            team_ol.run(season, refresh=refresh)
            defensive_stops.run(season, refresh=refresh)
        grade_season(season)
    return seasons


__all__ = ["run"]
