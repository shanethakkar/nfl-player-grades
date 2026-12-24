# 0032 - Grade stand-up edge rushers as EDGE, by role

- **Status**: Accepted
- **Date**: 2026-12-24
- **Amends**: 0020 (which LB-listed players EDGE grades), 0022 (who LB grades)

## Context

Rosters list 3-4 outside linebackers at LB. ADR-0020 moved one to EDGE when
he had enough pressures. That picks players by the outcome being graded: a
good year made him an edge rusher, a quiet one left him among the linebackers
or ungraded, and the EDGE pool held only the successful ones.

`AGENTS.md` lists role-based classification as out of scope. This is
narrower: it fixes which of two existing positions a player belongs to and
adds no new roles.

## Decision

An LB-listed defender is graded at EDGE when he is rarely targeted in
coverage and PFF codes him as an edge defender:

- fewer than 3.5% of his snaps end in a target, and `players.pff_position`
  is `ED`; or
- he has no PFF code (mostly rookies), and fewer than 3% do.

Everyone else listed at LB is graded at LB. One SQL condition,
`filters.lb_is_edge_sql`, decides both, so nobody is graded twice or missed.

## Consequences

- Pressure rate no longer decides who is graded on pressure rate.
- PFF's code is one value for a career, not a season. The coverage rate
  covers a player who changed jobs: Micah Parsons is an LB in 2021 and EDGE
  from 2022.
- An edge rusher who drops into coverage a lot can land at LB in some years
  (Andrew Van Ginkel). His Rating at a position uses only his seasons there.
