# Web

Next.js 15 (App Router) site, rendered once at build time from Postgres.

## Setup

```bash
cd web
cp .env.local.example .env.local
npm install
npm run dev
```

Visit http://localhost:3000.

## Layout

```
web/
├── src/
│   ├── app/              # routes; _views/ holds pages shared by two routes
│   ├── components/       # React components
│   ├── lib/
│   │   ├── data/         # every database query, one module per kind of page
│   │   ├── positions.ts  # labels and descriptions for positions and stats
│   │   ├── grade.ts      # the colour scale
│   │   └── weights.ts    # generated from the pipeline, don't edit
│   ├── types/            # generated from the DB schema
│   └── styles/
└── public/portraits/     # pixel portraits, named by gsis_id
```

## Conventions

- **Server components by default.** Only mark `'use client'` for
  interactivity.
- **All DB access goes through `src/lib/db.ts`**, from `src/lib/data/`, while
  building. The deployed site never queries the database.
- **Regular fans first.** Pages lead with one grade and familiar box-score
  stats. Advanced stats are one click away.
- **One grade per view.** Lists without a season show Overall (`player_ratings`).
  Lists for a season, and team pages, show that season's grade. Never put the
  two side by side, and don't add captions to explain them.
- **Tailwind for styling.** No CSS-in-JS.
