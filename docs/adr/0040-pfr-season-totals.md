# 0040 - Grade PFR stats from its season totals

- **Status**: Accepted
- **Date**: 2026-12-31
- **Relates to**: 0014 (RB), 0018 to 0022 (defense), 0025 (OL), 0031 (weekly refresh)

## Context

Targets, yards allowed, missed tackles, pressures and yards after contact come
from PFR through nflverse. We summed nflverse's per-game file. That file is
scraped once per game: it drops some games for some players and never picks up
PFR's later corrections. Through week 16 of 2026 it was missing Nohl Williams's
week 12 game (2 targets, an interception, a missed tackle), much of the
Thanksgiving week, and 56 yards PFR had since taken off Denzel Ward. Totals
differed for about one defender in six in targets, and 2024 and 2025 look the
same.

Snaps come from another source and were complete, so a missing game made a
corner's yards per snap look better than they were.

## Decision

Ingest PFR's season totals too (`pfr_season_def`, `pfr_season_rush`) and use
them in place of the per-game sums (`ingest/_pfr_totals.py`).

- A traded player uses his combined row.
- A player keeps his per-game sums if the season file has no PFR id for him
  (players who share a name) or shows fewer games than the per-game file.
- `pfr_rb_rush` holds the season totals for backs again. The weekly table
  stays for the odd/even-week Reliability splits.
- Season totals can't be capped at a week, so the weekly refresh compares
  games played with the schedule and stops if they already include the next
  week, as it does for the NGS summaries.

## Consequences

- In 2026, grades moved by 1.2 to 2.1 points on average at CB, S, LB, EDGE and
  iDL, and by 0.3 at RB. The largest move was 13 points (Rock Ya-Sin). Joey
  Porter Jr. and Jordan Hancock reached the ranking minimum.
- Earlier seasons keep their old grades until `nflgrades restate` runs.
- Reliability is still measured on per-game rows, with their gaps.
