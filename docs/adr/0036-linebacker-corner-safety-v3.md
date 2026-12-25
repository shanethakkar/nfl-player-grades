# 0036 - Stops and playing time for linebackers, corners and safeties

- **Status**: Accepted
- **Date**: 2026-12-25
- **Amends**: 0018, 0019, 0022, 0024, 0035

## Context

Linebacker was the weakest position. A Pro Bowl linebacker outgraded one who
wasn't only 67% of the time, against 78% or more everywhere else. Two causes:

- Tackle totals reward a linebacker for tackles eight yards downfield as much
  as tackles at the line.
- A part-time linebacker's per-snap rates were ranked against every-down
  players with harder jobs.

Corners also earned credit for tackles. Among corners that stat runs
backwards: they pile up tackles by giving up catches.

## Decision

**Stops.** A stop is a tackle on a play that lost the offense expected points.
Solo tackles count 1 and shared ones 0.5. Counted from play-by-play tacklers.

**Playing time.** Snaps played over his defense's snaps in the games he
appeared in. Games missed don't count against him. Coaches see assignments and
coverage that public data can't, and this is where it shows. It is capped at
0.20 of a Formula because it is steady whether or not a player is good.

| Position | Weights |
|---|---|
| LB | Coverage 0.20, playing time 0.20, run stops 0.15, passes defended 0.15, pass stops 0.10, tackles 0.10, pressure 0.10, missed tackles 0.10. TFL removed |
| CB | Coverage 0.45, passes defended 0.20, playing time 0.20, missed tackles 0.10, target rate 0.05. Tackles removed |
| S | Coverage 0.30, stops 0.15, passes defended 0.15, pressure 0.15, playing time 0.15, missed tackles 0.10. Tackles and TFL removed |

**Punters.** Net average now takes off 20 yards for a touchback. The ingest
read the wrong play-by-play field and recorded about one touchback a season
instead of about 145, so punts into the end zone counted in full.

**All-Pro teams** (AP, first and second) join the Pro Bowl in
`nflgrades validity`. They stay a sanity check and never pick a Formula
([ADR-0029](0029-reputation-free-evaluation.md)).

## Evidence

Chosen on 2018 to 2022, then read once on 2023 to 2025. "Outgrades" is the
chance an honored player outgrades one who wasn't, same season.

| Hold-out | LB | CB | S |
|---|---|---|---|
| Split-half reliability | 0.33 to 0.54 | 0.28 to 0.47 | 0.42 to 0.57 |
| Change, 95% interval | +0.06 to +0.42 | +0.11 to +0.28 | +0.09 to +0.24 |
| Year over year | 0.29 to 0.34 | 0.35 to 0.38 | 0.30 to 0.33 |
| Outgrades, All-Pro | 0.72 to 0.82 | 0.94 to 0.95 | 0.85 to 0.88 |
| Outgrades, Pro Bowl | 0.62 to 0.74 | 0.81 to 0.86 | 0.71 to 0.74 |

All three pass the ship rule. The Rating's correlation with the next season's
grade rises from 0.459 to 0.473.

**Most of the reliability gain is playing time.** Without it, LB and CB would
not pass. LB would still match All-Pros better (0.78).

## Tried and not shipped

- **RB**, cutting yards after the catch from 0.28 to 0.10, with or without
  playing time: no reliable gain on the hold-out.
- **K**, measured shrinkage (`k` = 135, hand-set 15): no difference.
- **P**, measured shrinkage (`k` = 58 and 246, hand-set 10 and 15): no
  difference.

K and P keep their hand-set `k`.

## Consequences

- `SKILL_SHARE` was measured again: CB 0.37, S 0.46, LB 0.30, P 0.33.
- Linebacker order changes a lot (rank correlation 0.71 with the old grades),
  CB and S less (0.91).
- LB is still the hardest defensive position to grade.
- The punter fix costs a little reliability on the hold-out (0.08, 95%
  interval 0.00 to 0.17). It ships because the old number was wrong.
- Team grades track point differential slightly less well: 0.852, from 0.866.
  The team weights were left alone, for the reason given in ADR-0035.
