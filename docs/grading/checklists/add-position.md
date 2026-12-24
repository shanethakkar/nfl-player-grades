# Adding a New Graded Position — Full Checklist

Derived from CB (ADR-0018) and Safety (ADR-0019) implementations.
Position code below is a placeholder — substitute the real code (e.g. "LB", "EDGE").

---

## 1. DB Migration

Create `db/migrations/00NN_<position>_coverage.sql`:
- Table: `pfr_def_coverage_<pos>` (or similar; grain = player_id + season)
- Include an index on `season`
- Wrap in `BEGIN; ... COMMIT;`

Run against Neon:
```
$env:DATABASE_URL = "<neon url>"; nflgrades migrate
```

Neon URL lives in `web/.env.local` → `DATABASE_URL` (the pooled one).
**Always set DATABASE_URL before importing nfl_grades.db or the local Docker engine is used.**

---

## 2. Pipeline: weights.py

Add to `pipeline/src/nfl_grades/grading/weights.py`:
- Component name constants: `POS_COMPONENT_X: str = "pos_x"`
- `POS_V1_WEIGHTS: dict[str, float]` — sum of |abs| values is the normalization denominator; don't need to sum to 1.0
- `POS_V1_SHRINKAGE_K: dict[str, float]` — "equivalent pseudo-sample" for EB shrinkage
- `POS_V1_RAW_VALUE_COLS: dict[str, str]` — component → feature column name in DataFrame
- `POS_V1_SAMPLE_SIZE_COLS: dict[str, str]` — component → n-column in DataFrame
- Qualification thresholds: `POS_V1_MIN_X_TO_GRADE`, `POS_V1_QUALIFIED_MIN_X`, `POS_V1_CONFIDENCE_FULL_X`

---

## 3. Pipeline: ingest module

Create `pipeline/src/nfl_grades/ingest/pfr_<pos>.py` (or add to pfr.py if very similar to CB):
- `PFR_DEF_COVERAGE_<POS>_MIN_SEASON = 2018`
- `run(season, refresh=False) → RunResult` — idempotent DELETE+INSERT
- Position filter against `players.position` (canonical values: QB/RB/WR/TE/OL/iDL/EDGE/LB/CB/S/K/P/LS)
- Use `cache_or_fetch("pfr_advstats_def", season)` for PFR coverage data
- Use `cache_or_fetch("nflvs_player_stats", season)` for nflverse stats (PBU, tackles, etc.)
- Player linkage: `pfr_id → (player_id, position, gsis_id)` from players table
- For nflverse: aggregate by `gsis_id` (nflverse uses gsis as `player_id` column)
- **Delete pattern**: `DELETE FROM <table> WHERE season = :season` (whole-season replace)

No need to add a new `SourceName` to `_cache.py` — `pfr_advstats_def` and `nflvs_player_stats` already registered and cover both CB and Safety use cases.

---

## 4. Pipeline: grading module

Create `pipeline/src/nfl_grades/grading/<pos>.py`:
- `POSITION = "POS"` constant
- `run(season) → RunResult` — guards on MIN_SEASON, calls extract/compute/write
- `extract_features(conn, season) → pd.DataFrame` — SQL pulls from the ingest table + player_seasons for snaps_defense
  - Compute all rate columns in Python (not SQL)
  - Coerce int/float columns carefully (fillna(0) for count cols, Float64 for nullable floats)
- `compute_grades(features) → pd.DataFrame` — shrink → zscore → NaN neutralize (fillna(0.0)) → composite → sigmoid → percentile
- `write_results(conn, graded, season) → (n_components, n_grades)`
  - **DELETE pattern**: `component_name LIKE 'pos_%'` — NOT `= ANY(:components)`. Using a prefix LIKE prevents orphaned rows if the formula changes between runs.
  - `role = None` if no role classification for this position

---

## 5. Pipeline: run.py + cli.py

In `pipeline/src/nfl_grades/grading/run.py`:
- Import the new grading module
- Add `"POS": pos_module.run` to `POSITION_RUNNERS`
- Add `pos_module.RunResult` to the `PositionRunResult` union type

In `pipeline/src/nfl_grades/cli.py`:
- Add `@ingest.command(name="pfr-def-coverage-pos")` command
- Add to `ingest all` command (inside `if season >= 2018:` block if PFR-limited)
- Update `grade` command's `--position` help string to include new position
- Update `_TOTAL_ATTRS` and `_QUAL_ATTRS` tuples in grade command to include `n_<pos>s_total` / `n_<pos>s_qualified`

---

## 6. Web

Everything about a position is data in two places:

- `web/src/lib/positions.ts`: an entry in `POSITIONS` (labels, box-score
  stats, minimum) and one in `COMPONENTS` for each stat in the grade (plain
  label, short table heading, one-line description, format).
- `web/src/lib/weights.ts`: generated. Run
  `python pipeline/scripts/sync_weights_to_web.py`.

If the box-score stats aren't loaded yet, add their query to
`web/src/lib/data/box.ts`. Home, leaderboards, player pages, team pages and
the methodology page pick the position up from there. Team pages place
starters in `web/src/lib/data/lineup.ts`.

---

## 7. ADR

Create `docs/adr/00NN-pos-v1-grading-formula.md` covering:
- Data sources + why
- Component table (name / weight / direction / rationale)
- Qualification thresholds and why
- Shrinkage k rationale per component
- NaN handling (known null sources)
- Alternatives considered

---

## 8. Run the Pipeline

```powershell
$env:DATABASE_URL = "<neon url from web/.env.local>"
Set-Location pipeline

# Ingest
foreach ($s in 2018..2025) { nflgrades ingest pfr-def-coverage-pos --season $s }

# Grade everything, including team grades and Ratings.
nflgrades restate --first 2018 --last 2025
```

Sanity check: query top 10 qualified players for the most recent season and verify they are recognizable names at the right tier.

---

## Key Gotchas

- **Delete pattern (CRITICAL when removing components)**: graders MUST use `component_name LIKE 'pos_%'` in `_DELETE_STAT_COMPONENTS`, NOT `= ANY(:components)`. See [../checklists/removing-a-component.md](removing-a-component.md) for the full workflow.
- **DATABASE_URL must be set BEFORE any Python import of nfl_grades.db** — the engine is cached at import time; setting it after won't help. Use the CLI (sets env before Python starts) rather than inline `os.environ` scripts.
- **Neon URL**: pooled endpoint in `web/.env.local` → `DATABASE_URL`; direct (non-pooled) for migrations is same host with `-pooler` removed from hostname
- **nflverse position codes**: in `nflvs_player_stats`, safety positions may appear as "SS", "FS", "S", or "DB". Don't filter by position in the nflverse aggregate — rely on our players table join instead.
- **Missed tackle / PFR tackling columns**: `pfr_advstats_def` includes missed tackle counts (confirmed present 2018-2025). Try multiple column name variants and log gracefully if none found.
- **Mixed-case position codes (iDL)**: the DB and the web use `iDL` exactly. `tab` in `positions.ts` holds what people see.
