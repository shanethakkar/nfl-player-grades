# 0038 - Team grades from results

- **Status**: Accepted
- **Date**: 2026-12-25
- **Supersedes**: 0026, and 0037 except its snap split for traded players

## Context

ADR-0037 made team grades half player grades and half results. The player half
added nothing. Given a defense's results, its player grades had no further say
in how it did the next season (coefficient -0.01, standard error 0.09).

That left two questions: which results, and with what weights.

## Test

Each regular season from 2016 to 2026 was split into random halves. Every
measure was taken on one half, adjusted for opponents, and scored on how well
it predicted opponent-adjusted points per play in the other. Models were tuned
on 2016 to 2022. 2023 to 2026 was held out.

| | Offense, tuning | Offense, held out | Defense, tuning | Defense, held out |
|---|---|---|---|---|
| EPA per play | 0.58 | 0.61 | 0.34 | 0.38 |
| **EPA and success rate** | **0.61** | **0.62** | **0.36** | **0.42** |
| Pass and rush EPA, separate | 0.57 | 0.60 | 0.33 | 0.38 |
| Lasso on all 29 measures | 0.62 | 0.64 | 0.37 | 0.42 |
| Random forest on all 29 | 0.61 | 0.62 | 0.37 | 0.38 |
| Gradient boosting on all 29 | 0.60 | 0.60 | 0.35 | 0.37 |

Correlations, averaged over seasons. Turnovers, sacks, hits, red-zone and
late-down EPA were each worse alone than plain EPA.

## Decision

- **Offense and defense: EPA per play and success rate, half each.** Ridge
  regression gave them equal weight unprompted (0.31 and 0.31 on offense, 0.21
  and 0.16 on defense). The lasso gained 0.02 on offense and nothing on
  defense, in part by rewarding teams for passing more often, which is a
  style and not a result.
- **Garbage time counts.** Leaving it out predicted slightly worse, 0.545
  against 0.556 for overall in tuning and 0.583 against 0.586 held out.
- **Special teams: EPA per game on kicks, punts and returns.** Predicts the
  next season's special teams better than the kicker and punter grades did,
  0.19 against 0.15.
- **Overall: 55% offense, 35% defense, 10% special teams.** The best weights
  for predicting margin were 0.60, 0.32 and 0.08. The best for explaining the
  season's own margins were 0.50, 0.37 and 0.12. These sit between.
- **Position grades stay on team pages** and carry no weight.

## Evidence

| Correlation with the next season, 224 pairs | Players | ADR-0037 | Now |
|---|---|---|---|
| Offense | 0.42 | 0.43 | 0.44 |
| Defense | 0.17 | 0.23 | 0.28 |
| Overall, with point differential | 0.39 | 0.42 | 0.45 |

Against EPA alone, the pair predicted overall margin better in 10 of 11
seasons, by 0.03 (90% interval 0.02 to 0.04).

It doesn't pick winners any better than EPA alone: 64% of games from week 5 on
for 2016 to 2022, 65% for 2023 to 2026. The betting line got 67% and 69%.

The held-out seasons were read for every row above, so treat small gaps
between them as noise.

## Consequences

- A team grade says how good a team was. The position grades say how good its
  players were. The two can disagree, and Dallas in 2024 does: safeties 4th,
  defense 26th.
- Grades follow point differential closely, 0.95. What they add is the
  adjustment for opponents and the split by side of the ball.
- Injuries aren't considered. A team that lost its quarterback in week 10 is
  graded on all of its games.
