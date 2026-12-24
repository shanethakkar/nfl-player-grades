import type { Route } from "next";

/**
 * Season is part of the path so every page can be built ahead of time. The
 * latest season has the short address: `/position/QB`, not
 * `/season/2026/position/QB`. Older `?season=` links redirect in
 * next.config.mjs.
 */
export function boardHref(position: string | null, season?: number | null, latest?: number): Route {
  const past = season != null && season !== latest;
  if (position === null) return (past ? `/season/${season}` : "/players") as Route;
  return (past ? `/season/${season}/position/${position}` : `/position/${position}`) as Route;
}

export function teamHref(abbr: string, season?: number | null, latest?: number): Route {
  return (season == null || season === latest ? `/teams/${abbr}` : `/teams/${abbr}/${season}`) as Route;
}

export function teamsHref(season?: number | null, latest?: number): Route {
  return (season == null || season === latest ? "/teams" : `/teams/season/${season}`) as Route;
}
