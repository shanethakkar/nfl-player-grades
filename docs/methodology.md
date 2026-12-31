# Methodology

This document is the source of truth for how grades are computed. The site's
`/methodology` page is a shorter version for fans, written by hand in
`web/src/app/methodology/page.tsx`. If you change how grades work, update
this file first, then that page. For the full decision record behind any
specific choice, each section links out to the relevant ADR.

## Scope

- **Time range:** 2016-present. QB, RB, WR, TE, K and P are graded for
  2016 on; CB, S, EDGE, iDL, LB and OL for 2018 on (PFR advanced
  defense and pass-rush data start in 2018).
- **Positions graded:** QB, RB, WR, TE, CB, S, EDGE, iDL, LB, K, P, plus
  OL as a team-level unit (see [§Position tiers](#position-tiers)).
- **Opponent adjustment:** per-play offensive stats are adjusted for the
  defense faced ([ADR-0033](adr/0033-opponent-adjustment.md)).
- **Two numbers:** a *season grade* says how a player played that year. The
  *Rating* estimates how good he is from up to four seasons
  ([ADR-0034](adr/0034-rating-and-scale.md)). The site calls it Overall.
  Lists open on the season grade from week 9 on, and on Overall before that.

## Position tiers

Position tiers describe the **quality of public data** at each position,
which bounds how precise a grade at that position can be. This is a
design tier, not the per-season `data_tier` column (which tracks
per-season feature availability; see
[ADR-0003](adr/0003-data-tier-and-qualified-as-first-class-columns.md)).

| Tier | Positions                | Status  | Notes                                     |
|------|--------------------------|---------|-------------------------------------------|
| 1    | QB, RB, WR, TE           | Shipped | Rich PBP + NGS data                       |
| 2    | CB, S, EDGE              | Shipped | PFR coverage / pass-rush charting (2018+) |
| 3    | OL, iDL, off-ball LB, K, P | Shipped | Proxy stats; OL graded per team, not per player |

## Per-season grading pipeline

For each `(season, position, player)` the pipeline produces one
`season_grades` row and N `stat_components` rows (one per component):

1. **Extract raw component stats** from PBP, NGS, and PFR-derived data
   (one SQL query per position — see `pipeline/src/nfl_grades/grading/<position>.py`).
2. **Apply garbage-time filter** on play-by-play components: plays in
   the 4th quarter or later with a margin over 21, or in the last 5
   minutes of the 4th with a margin over 14, are dropped
   (`grading/filters.py`, ADR-0013). Win probability is not used.
3. **Adjust for the defense faced** on QB EPA, CPOE and success rate, RB
   rushing EPA and success rate, and WR/TE EPA and success rate per target
   ([ADR-0033](adr/0033-opponent-adjustment.md)). The site shows the plain
   rate.
4. **Empirical Bayes shrinkage** toward the positional mean, by sample size.
   Each `k` is measured from split-half reliability: it is the sample at which
   a stat is half signal, half noise
   ([ADR-0035](adr/0035-formulas-v2-measured-shrinkage.md)). K and P keep
   hand-set values, because measured ones made no difference
   ([ADR-0036](adr/0036-linebacker-corner-safety-v3.md)).
5. **Z-score within (season, position)** using the plain (unweighted)
   mean and sample SD of the qualified players. Every player, qualified
   or not, is z-scored against that distribution.
6. **Hand-picked weights** combine component z-scores. They live only in
   `pipeline/src/nfl_grades/grading/weights.py`, which says how they were
   chosen.
7. **Composite** = signed weighted sum ÷ sum of |weights|, taken over
   the components the player actually has. The magnitude-sum denominator
   lets negative-weighted components (fumble rate) contribute their
   designed share. A missing component (no NGS row, drops before 2022,
   RB yards after contact before 2018) drops out and the remaining
   weights are renormalized, rather than being scored as league average
   ([ADR-0028](adr/0028-standardize-composite-before-sigmoid.md)).
8. **Standardize** the composite: divide it by its SD over the qualified
   players of that position-season, so it has unit SD at every position
   ([ADR-0028](adr/0028-standardize-composite-before-sigmoid.md)). Without this, positions whose components are
   weakly correlated (LB, S) could never reach the top of the scale. A
   position-season with fewer than 10 qualified players is not graded.

### Composite → grade

```
grade = 40 + 60 / (1 + exp(-(0.85 z + 0.336)))
```

| z | Grade | |
|---|---|---|
| +2 | 93 | |
| +1 | 86 | |
| 0 | 75 | average starter |
| -1 | 62 | |
| -2 | 52 | |

Grades run from 40 to 100. Season grades, team grades and Ratings share the
curve ([ADR-0034](adr/0034-rating-and-scale.md)). Because `z` is standardized,
a grade means the same distance from the pack at every position and season.

## Qualification thresholds

Each position has two thresholds:

- **Minimum to grade at all** — below this, no `season_grades` row is
  written. Keeps low-sample noise out of the leaderboards and the
  z-score population.
- **Qualified for leaderboard** — above this, `qualified = true`.
  Non-qualified rows are stored for reference and shown "below the
  fold" on the leaderboard.

| Pos  | Min to grade | Qualified | Unit |
|------|--------------|-----------|------|
| QB   | 1            | 200       | dropbacks |
| RB   | 30           | 120       | touches |
| WR   | 20           | 50        | targets |
| TE   | 15           | 40        | targets |
| CB   | 25           | 30        | targets in coverage |
| S    | 200          | 400       | defensive snaps |
| EDGE | 200          | 400       | defensive snaps |
| iDL  | 200          | 400       | defensive snaps |
| LB   | 200          | 600       | defensive snaps |
| K    | 10           | 20        | FG attempts |
| P    | 25           | 40        | punts |
| OL   | —            | all 32    | team units |

Thresholds live in `pipeline/src/nfl_grades/grading/weights.py`.

Blocking TEs (<15 targets) have no `season_grades` row; their season
is visible on team rosters but they are not ranked against receiving
TEs.

## Which position a player is graded at

The roster position, with three corrections:

- 3-4 defensive ends are graded at iDL
  ([ADR-0030](adr/0030-3-4-defensive-ends-are-idl.md)).
- Edge rushers listed at LB are graded at EDGE, by coverage rate and PFF's
  position code, never by pressures
  ([ADR-0032](adr/0032-edge-rushers-by-role.md)).
- Someone listed on one side of the ball who plays more snaps on the other is
  graded at his main position there (Travis Hunter, listed at WR in 2026 with
  770 snaps at corner and 97 on offense).

## Role-specific grading (TE only)

TE v1 is the one position where role changes the composite. See
[ADR-0016](adr/0016-te-v1-grading-formula.md):

- `receiving_te` / `balanced_te`: the full composite.
- `blocking_te`: same components, but `te_target_earn_rate` is stored
  (`used_in_composite = false`) and the other weights are renormalized. A pure blocker
  shouldn't be penalized for low target earn rate — that's the job.

Role is stored on `season_grades.role`; the reason for any data-tier
bump is stored on `season_grades.data_tier_reason`.

## Rating

One row per player per season in `player_ratings`, computed in
`pipeline/src/nfl_grades/career/` ([ADR-0034](adr/0034-rating-and-scale.md)).
A Gaussian model combines up to four seasons ending at that one. Recent and
fuller seasons count more, and how far a single season moves the Rating
depends on how steady the position is. The likely range is one posterior SD
either side. OL has no Rating.

## Team grades

One row per team per season in `team_grades`
([ADR-0038](adr/0038-team-grades-from-results.md)). Teams are graded on
results, not on their players' grades:

- **Offense and defense:** expected points per play and success rate, equally
  weighted. Both are adjusted for opponents and count every run and pass.
- **Special teams:** expected points per game from kicks, punts and returns.
- **Season grade:** 55% offense, 35% defense, 10% special teams.

`team_grade_components` holds the player grades by position shown beside them,
averaged by the snaps each player took for that team. They carry no weight.

## Team Overall

One row per team per season in `team_ratings`
([ADR-0039](adr/0039-team-overall.md)): how good the team is now. It starts
from half of last season's rating, moves toward this season's results as games
are played, and adjusts when the current quarterback isn't the one who played
those games. The likely range is one posterior SD either side.

Team pages split it into points against an average team. A quarterback change
under one point is shown as part of offense. The Teams page always counts it
there, so its three columns add up to the Overall. Points per game, yards per play
and turnovers are shown for context and carry no weight.

## Cross-position comparability

- **Ordinally comparable**: a 90 is the same distance above an average
  starter at every graded position and season
  ([ADR-0028](adr/0028-standardize-composite-before-sigmoid.md)).
- **NOT cardinally comparable**: a 92 QB contributes more to winning
  than a 92 TE. Positions have different leverage.
- The site's Top 100 sorts Ratings, or one season's grades, across positions.

## Validation

`nflgrades evaluate` scores a Formula on seasons it wasn't chosen on
([ADR-0029](adr/0029-reputation-free-evaluation.md), `docs/grading/audit-playbook.md`). On 2023-2025:

| | Split-half reliability | Year over year |
|---|---|---|
| WR | 0.80 | 0.49 |
| QB | 0.73 | 0.40 |
| S | 0.57 | 0.33 |
| TE | 0.55 | 0.49 |
| LB | 0.54 | 0.34 |
| CB | 0.47 | 0.38 |
| RB | 0.30 | 0.26 |

The Rating predicts the next season's grade at 0.47; last season's grade alone
manages 0.42. Team grades correlate with point differential at 0.95
and with the next season's at 0.45. The team Overall
picked 66% of winners from 2023 to 2026; the betting line picked 68%.

`nflgrades validity` checks grades against Pro Bowls and AP All-Pro teams.
They never pick a Formula. This is the chance an honored player outgrades one
who wasn't in the same season, 2018 on:

| | All-Pro | Pro Bowl |
|---|---|---|
| QB | 0.97 | 0.88 |
| WR | 0.96 | 0.91 |
| CB | 0.96 | 0.87 |
| iDL | 0.95 | 0.91 |
| TE | 0.94 | 0.82 |
| EDGE | 0.93 | 0.86 |
| S | 0.92 | 0.84 |
| K | 0.92 | 0.86 |
| P | 0.92 | 0.95 |
| RB | 0.90 | 0.83 |
| LB | 0.88 | 0.79 |

## Limitations

- **No quarterback or teammate adjustment.** A receiver's efficiency depends
  on who throws to him ([ADR-0017](adr/0017-v1-face-check-offense-context-contamination.md)). Share of targets, which
  depends on it less, leads the WR Formula partly for that reason.
- **Defensive stats aren't adjusted for opponent.** PFR publishes them as
  season totals.
- **No blocking data for one player.** OL is a unit grade; TE, RB and WR get
  no credit for blocking.
- **Playing time counts at LB, CB and S.** Someone stuck behind a star on a
  deep defense loses a little for it.
- **Coverage is charged to the nearest defender**, whatever the call was.
- **Depth charts** refresh weekly in season, and are end-of-season snapshots
  for past years.
- **The Rating has no aging curve** and doesn't know about injuries.
