# 0035 - Formulas v2, with measured shrinkage

- **Status**: Accepted
- **Date**: 2026-12-24
- **Amends**: 0013, 0015, 0016, 0018 to 0022

## Context

The v1 shrinkage constants were set by hand, and some were far off. The audit
playbook (ADR-0029) also found gaps in the Formulas: designed quarterback runs
were ignored, receivers were judged mostly on efficiency that depends on their
quarterback, and a corner nobody threw at got no credit for it.

## Decision

**Shrinkage is measured.** `k = n (1 - R) / R`, where `R` is split-half
reliability at average sample `n`, over 2016 to 2022. That is the sample at
which a stat is half signal and half noise.

**Formulas:**

| Position | Change |
|---|---|
| QB | One EPA per play over dropbacks and designed runs |
| WR | Share of team targets leads (0.40), counting only games he played. Drop rate removed: with a measured `k` it moved almost nobody |
| TE | Share of team targets joins value per target at the top (0.25 each) |
| CB, S | Yards, touchdowns and interceptions allowed per snap, not per target |
| CB, S | Passes defended per snap. CB adds tackling, S adds pressures |
| EDGE, iDL | Pressure weighs more (0.50, 0.45) and sacks less (0.20, 0.15), since pressures repeat and sacks are partly luck |
| LB | Tackles per snap leads (0.25); yards allowed per snap replaces passer rating allowed |

RB, K and P keep their v1 weights.

Weights are still round numbers set by judgment. They were picked from a short
list on 2016 to 2022 and checked on 2023 to 2025, and are not fitted.

## Consequences

- Hold-out split-half reliability: WR 0.80 (from 0.56), QB 0.73 (0.69), TE
  0.55 (0.39), RB 0.30 (0.27).
- In 2025 and 2026 the order barely changes at QB, RB, TE, EDGE, iDL, K and P
  (rank correlation 0.96 or more with v1). WR, S and LB move somewhat (0.87
  to 0.95). CB moves most (0.77).
- **Team grades track results slightly less well.** Correlation with point
  differential went from 0.885 to 0.866, because the team weights (ADR-0026)
  were fitted to v1 player grades. They were left alone: refitting them to
  points would hide a change in the player grades instead of testing it.
