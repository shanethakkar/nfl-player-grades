# 0034 - A multi-season Rating, and a scale where an average starter is 75

- **Status**: Accepted
- **Date**: 2026-12-24
- **Supersedes**: 0008 (sigmoid parameters); replaces the planned Kalman
  career grade

## Context

Fans want one number for how good a player is. A season grade isn't that: it
says how he played this year, and at some positions most of the difference
between players in one season is luck.

The old scale also misread. It ran 0 to 100 with an average starter at 50,
which looks like a failing mark to anyone used to sports-game ratings.

## Decision

**Scale.** Season grades, team grades and Ratings all use

```
grade = 40 + 60 / (1 + exp(-(0.85 z + 0.336)))
```

so z = 0 is 75, +1 is 86, +2 is 93 and -2 is 52. The order of players doesn't
change.

**Rating.** Estimate true skill from up to four seasons with a Gaussian model
(`career/rating.py`):

- Skill a year apart correlates at 0.88. Any value from 0.80 to 0.95 predicts
  about equally well.
- A season is skill plus noise. The skill share is measured per position from
  how well a player's seasons agree with each other: 0.85 for iDL and 0.76
  for TE, down to 0.22 for CB and LB and 0.17 for K.
- A season counts by how much of a full one he played.

The result is a Rating and a likely range of one posterior SD either side.
Every season has its own Rating, built only from that season and the ones
before it. A player is rated if he was Qualified this season or last, and
ranked if he is Qualified this season.

*Changed 2026-12-24:* the site ranks everyone with a Rating, so a star who has
missed time keeps his place on the Overall lists. `player_ratings.ranked`
still means Qualified this season and only limits season grades and the
"Biggest changes" list.

## Consequences

- Asked to predict the next season's grade for 2023 to 2025, the Rating
  correlates at 0.46. Last season's grade alone gives 0.41.
- One great year moves an interior lineman's Rating far more than a corner's.
  That is intended.
- Grades before and after this change can't be compared. Every season was
  regraded.
- The model has no aging curve, and doesn't know about injuries or a new
  team.
- OL is graded as a unit and has no Rating.
