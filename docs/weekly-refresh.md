# Weekly refresh (Provisional grades)

`nflgrades weekly --season N` refreshes one season end-to-end: it downloads
every nflverse source once, caps them at the last completed regular-season
week, refuses to write anything if a source lags that week, runs every
ingest stage, then writes all grades in one transaction. Design: ADR-0031.

In season it runs on GitHub Actions (`.github/workflows/weekly.yml`, "Weekly
grades") every Wednesday at 12:23 UTC (6:23am CST / 7:23am CDT), September through
January, against Neon, with a same-day backup slot at 18:47 UTC that skips
itself if the first run already succeeded. After the grades are written the
workflow triggers a Vercel deploy hook that rebuilds the website.

## One-time setup

1. **Apply migrations to Neon** before deploying a web app that needs them.
   The weekly run doesn't migrate; the "Restate all seasons" workflow does:

   ```powershell
   $env:DATABASE_URL = "<Neon URL>"
   nflgrades migrate
   ```

2. **Add the `DATABASE_URL` secret.** Use Neon's *direct* endpoint, not the
   pooler: in the Neon console, Connect → turn "Connection pooling" off, or
   take the pooled URL and delete `-pooler` from the host
   (`ep-...-pooler.c-6...` → `ep-....c-6...`). Keep `?sslmode=require`.

   ```bash
   gh secret set DATABASE_URL --repo shanethakkar/nfl-player-grades
   # paste the URL at the prompt
   ```

   The secret is the only copy of the Neon URL outside your local env files.

3. **Push**, then run it once by hand: GitHub → Actions → "Weekly grades" →
   Run workflow (leave season blank). Or:

   ```bash
   gh workflow run weekly.yml --repo shanethakkar/nfl-player-grades
   gh run watch --repo shanethakkar/nfl-player-grades
   ```

## After a Formula change: restate every season

`weekly` only touches the current season. When a Formula or the schema
changes, run GitHub → Actions → "Restate all seasons" → Run workflow
(`.github/workflows/restate.yml`). It applies migrations, regrades every
completed season, refreshes the current one and rebuilds the site.

Run it right after merging. Until it finishes, the live site keeps its last
build: a new build fails on purpose if the database has no Ratings.

## Website rebuild (deploy hook)

The website is fully static. Every page (about 3.4k: the leaderboards, team
pages and the ~2.9k graded players) is rendered once during `next build`, and
the deployed site never connects to the database, so Neon can scale to zero
between weekly runs and crawler traffic is served from Vercel's CDN. New
grades appear only when the site is rebuilt, which is the last step of the
weekly workflow.

- Needs the `VERCEL_DEPLOY_HOOK` repository secret: a Vercel deploy hook
  for the `nfl-player-grades-k1lf` project's production branch (`main`). Create
  it in Vercel → Project → Settings → Git → Deploy Hooks (name it
  `weekly-grades-refresh`), then:

  ```bash
  gh secret set VERCEL_DEPLOY_HOOK --repo shanethakkar/nfl-player-grades
  # paste the hook URL at the prompt
  ```

  The URL is a bearer secret: anyone holding it can trigger builds (limited to
  60 per hour). To rotate it, delete the hook in Vercel, create a new one and
  update the secret.
- The Vercel project needs `DATABASE_URL` available in the **Build**
  environment (it is read only while building; the runtime guard in
  `web/src/lib/db.ts` throws on any query after deploy).
- A failed hook call fails the workflow; re-run it (the pipeline step is
  idempotent) or run the rebuild by hand:
  `curl -X POST "$VERCEL_DEPLOY_HOOK"` or Vercel → Deployments → Redeploy
  the latest production deployment with "Use existing Build Cache" off.
- The build fails (and the previous deployment keeps serving) if the database
  can't be read; it never ships an empty site.
- There is no cache purge, no `REVALIDATE_SECRET` and no `/api/revalidate`.
  The search box uses a static `/api/players/search-index` file generated at
  build time.

## When a run fails

GitHub emails you; the previous week's grades are still live.

- **`sources not through week N ... ngs_passing at week N-1`**: an nflverse
  source hasn't published the last week yet. Re-run the workflow later in
  the day.
- **`... season summaries already include games after week N`**: NGS has
  started the next week, and its season-summary row can't be capped. Re-run
  once that week is complete (the Wednesday schedule avoids this), or see
  the override below.
- **Anything else**: the grade transaction rolled back, so grades are
  unchanged. Ingest tables may already hold the new week; the next
  successful run overwrites them. The failing stage is in `pipeline_runs`
  (`status = 'error'`, traceback in `notes`). The `weekly` row is the one
  to trust: `grading:*` rows from the same run can read `ok` even though
  the transaction they wrote into was rolled back.

Before week 1 is complete the command does nothing and succeeds. After the
final regular-season week, the next run writes the season as complete
(`through_week` NULL) and the Provisional labels disappear.

## Running it by hand

```powershell
$env:DATABASE_URL = "<Neon URL>"
nflgrades weekly --season 2026
```

Tuesday and Wednesday work as is. From Thursday night's game until Monday
night's is final, NGS season summaries already include the next week's
games and can't be capped, so the run refuses. Every other source is
capped at the last completed week.

To run anyway in that window, pass `--allow-ngs-ahead` (in Actions: tick
"allow_ngs_ahead" on Run workflow). Everything is still graded through the
last completed week, except RB RYOE and WR/TE separation, which include the
games already played in the next week. The run notes this in
`pipeline_runs`, and the next clean run (the Wednesday schedule) restates
it. Every other check still applies.
