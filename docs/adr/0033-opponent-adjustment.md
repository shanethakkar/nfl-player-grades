# 0033 - Adjust per-play stats for the defense faced

- **Status**: Accepted
- **Date**: 2026-12-24
- **Supersedes**: the opponent-adjustment section of 0029, and the deferral in
  0013 to 0016

## Context

v1 treated a gain against the best defense and the worst one alike. Over 17
games schedules mostly even out, but not completely, and a Provisional grade
can rest on three or four opponents.

ADR-0029 kept adjustment out except as a candidate for QB. Tested on its three
criteria with everything else held at v1, with hold-out seasons 2023 to 2025:

| | Reliability | Year over year | Next-season production |
|---|---|---|---|
| QB | 0.688 to 0.728 | 0.369 to 0.400 | 0.398 to 0.418 |
| RB | 0.266 to 0.276 | 0.238 to 0.251 | 0.199 to 0.214 |
| WR | 0.557 to 0.572 | 0.317 to 0.317 | 0.162 to 0.163 |
| TE | 0.393 to 0.399 | 0.495 to 0.495 | 0.464 to 0.455 |

QB wins on the hold-out. The other three gain a little or nothing, and are
adjusted too, so that a play means the same thing at every offensive position.

## Decision

Reduce each play's value by what that defense allows above league average:

```
allowance(D, O) = sum(value - league mean, over D's plays not against O)
                  / (number of those plays + 200)
```

- **The player's own offense is left out**, so a great season doesn't raise
  the bar it is measured against.
- **200 average plays are mixed in** (about six games of dropbacks), so the
  adjustment stays small early in a season.
- **Applied to** QB EPA, CPOE and success rate; RB rushing EPA and success
  rate; WR and TE EPA and success rate per target.
- **Not applied to** yards over expected and separation, which are already
  relative to the play; RB receiving EPA (too few targets); or any defensive
  stat, because the public charting is published as season totals.

The site and `stat_components.raw_value` keep the plain rate. Only scoring
uses the adjusted one.

## Consequences

- The adjustment is one pass, not iterated. A defense is judged on what it
  allowed, not on how good the offenses it played were.
- Grades move a little every week as opponents play more games.
