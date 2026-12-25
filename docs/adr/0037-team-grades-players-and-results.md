# 0037 - Team grades: half players, half results

- **Status**: Superseded by 0038, except the snap split for traded players
- **Date**: 2026-12-25
- **Amends**: 0026

## Context

Team grades were an average of player grades. Two problems:

- **Defense.** The grade correlated with opponent-adjusted defense at only
  0.70 on 2023 to 2025, against 0.94 for offense. Dallas graded 7th on defense
  in 2024 and allowed the second-most points in the league. Public player
  stats miss scheme and coverage as a unit.
- **Trades.** A traded player's whole season counted for his last team, though
  ADR-0026 says it should be split. `player_seasons` keeps one row a season.

The weights were not the problem. Fitted again on 2018 to 2022, they barely
moved the hold-out: 0.861 to 0.868 with point differential, and 0.69 to 0.68
for defense. They stay as they were.

## Decision

**Offense and defense are half player grades and half team results.** Results
are expected points per play, with every offense and defense rated together so
each one's opponents are accounted for. Garbage time is left out. 200 average
plays are added to each rating to steady the first weeks of a season. Kicking
stays player grades only.

**Players count for each team by the snaps they took there**, from the new
`player_team_snaps`.

The even split is a judgment, not a fit. Any share of results raises the
correlation with results, so that can't choose it.

## Evidence

| 2023 to 2025 | Before | After |
|---|---|---|
| Offense and opponent-adjusted offense | 0.94 | 0.99 |
| Defense and opponent-adjusted defense | 0.70 | 0.92 |
| Defense and points allowed | 0.61 | 0.77 |
| Overall and point differential | 0.86 | 0.94 |
| Offense and next season's offense | 0.45 | 0.47 |
| Defense and next season's defense | 0.07 | 0.12 |
| Overall and next season's point differential | 0.26 | 0.29 |

The first four rise partly by construction. The last three don't, and all
move the right way, but on 64 team-seasons the gains are within noise.

## Consequences

- A team grade now says how good a team was, not how good its players were.
- A defense can grade below every one of its position groups, or above them.
- `team_grades` keeps the player half (`*_players_z`) and the results
  (`*_epa`) apart.
