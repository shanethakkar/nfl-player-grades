# 0039 - A team Overall beside the season grade

- **Status**: Accepted
- **Date**: 2026-12-25
- **Relates to**: 0034 (the player Overall), 0038 (team season grades)

## Context

ADR-0038 grades what a team did in a season. That doesn't answer how good the
team is today. In September it rests on a game or two, and it never notices
that the quarterback changed. Players already have two numbers for this: an
Overall and a season grade.

## Decision

`team_ratings` holds one Overall per team per season, in points better than an
average team on a neutral field, put on the grade scale with 5.5 points as one
standard deviation.

- **Offense and defense** use EPA per play and success rate, as in ADR-0038.
  Each starts at half of last season's rating, worth 400 plays, about six
  games.
- **Special teams** is EPA per game, started the same way and worth 12 games.
- **Quarterback.** Each quarterback has a value: EPA per dropback with a
  half-life of 26 weeks, starting from 150 dropbacks at -0.06. The team moves
  by the difference between today's starter and the ones who took the
  dropbacks behind its rating. The starter is first on the latest depth chart.
- **Range.** One posterior standard deviation either side.

Points per unit were fitted on 2017 to 2022 games.

## Evidence

Every game from 2017 to 2026 was predicted from what was known before it.
2023 to 2026 was held out. Each cell is average miss in points, then the share
of winners picked.

| | 2017 to 2022 | 2023 to 2026 | Held out, weeks 1 to 6 |
|---|---|---|---|
| **As built** | 10.14, 65.4% | 10.04, 66.0% | 10.25, 60.2% |
| Without special teams | 10.17, 63.9% | 10.06, 64.9% | 10.21, 61.2% |
| Without the quarterback | 10.22, 64.3% | 10.12, 64.6% | 10.28, 60.4% |
| Betting line | 9.94, 66.0% | 9.66, 68.0% | 9.84, 65.3% |

In an earlier test without special teams, using this season alone missed by
10.32 on the held-out seasons and picked 60.8% (53.1% in weeks 1 to 6).
Adding last season took that to 10.16 and 63.5%.

The settings are not finely tuned and don't need to be. Halving or doubling
the special teams start, or moving the others by a quarter to three quarters,
changed the held-out miss by 0.04 points at most.

The range holds up. How far a team's rating moved from weeks 2, 4, 8 and 12 to
the end of the season fell within one standard deviation of what the model
expected 68%, 68%, 65% and 65% of the time.

Also tried, with no gain worth keeping: discounting fumble recoveries and
interceptions, adjusting for home field, and weighting recent weeks more.

The held-out seasons have now been read many times. Treat small gaps between
rows as noise.

## Consequences

- `/teams` ranks by Overall. A season in the picker ranks by that season's
  grade, the same as player boards.
- The two numbers part when the quarterback changes. New England in 2026 is
  13th by grade and 20th by Overall with Tommy DeVito in for Drake Maye.
- Only quarterback injuries count. Losing a left tackle changes nothing until
  the results do.
- A finished season's Overall uses its last depth chart, so a quarterback
  rested in week 18 is still the starter.
- Offseason moves other than quarterback are invisible until games are played.
