<img src="web/public/logo.svg" width="75" alt="">

# NFL Player Grades

[nfl-grades.shanethakkar.com](https://nfl-grades.shanethakkar.com) rates every NFL player and team from public play-by-play data.

- **A grade for every season since 2016** (2018 for defenders and offensive lines). An average starter is 75.
- **An Overall** that combines up to four seasons into one estimate of how good a player is, with a likely range
- **Team pages** with the starting lineup and how each position group ranks
- **Updated every Wednesday** during the season

How it works: [`docs/methodology.md`](./docs/methodology.md).

## For AI agents and new contributors

**Read [`AGENTS.md`](./AGENTS.md) first.** It tells you what's built, what's
stubbed, and the conventions you must follow.

Design decisions live in [`docs/adr/`](./docs/adr/). Don't propose
structural changes without checking those first.

## Repository layout

```
nfl-player-grades/
├── AGENTS.md            # READ FIRST: project state + conventions
├── pipeline/            # Python: data ingestion + grading
├── db/                  # SQL migrations (source of truth for schema)
├── web/                 # Next.js App Router frontend + API routes
├── docs/
│   ├── adr/             # Architecture Decision Records
│   ├── methodology.md   # How grades are computed
│   ├── schema.md        # Entity diagram + read/write paths
│   └── data-sources.md  # Which nflverse sources feed what
├── docker-compose.yml
└── .env.example
```

See each subdirectory's `README.md` for details.

## Quickstart

1. **Configure env**

   ```bash
   cp .env.example .env
   ```

2. **Start local Postgres**

   ```bash
   docker compose up -d db
   ```

3. **Set up the Python pipeline**

   ```bash
   cd pipeline
   python -m venv .venv
   .venv\Scripts\Activate.ps1        # Windows PowerShell
   # source .venv/bin/activate       # macOS / Linux
   pip install -e ".[dev]"
   ```

4. **Apply schema migrations + seeds**

   ```bash
   nflgrades migrate --seeds
   ```

5. **Generate web types from the live DB**

   ```bash
   nflgrades gen-types
   ```

6. **Run the web app**

   ```bash
   cd ../web
   cp .env.local.example .env.local
   npm install
   npm run dev
   ```

   Visit <http://localhost:3000>.

## CLI reference

```bash
nflgrades migrate [--seeds] [--dry-run]    # apply pending DB migrations
nflgrades gen-types [--check]              # write web/src/types/db.generated.ts
nflgrades weekly --season 2026             # ingest and grade the season in progress
nflgrades restate --first 2016 --last 2025 # regrade past seasons after a Formula change
nflgrades evaluate --help                  # score a Formula on hold-out seasons
nflgrades --help                           # everything else
```

## License

TBD.
