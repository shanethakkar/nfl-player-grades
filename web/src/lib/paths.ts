import type { Route } from "next";

/**
 * A leaderboard. Without a season it ranks by Overall: `/position/QB`. With one
 * it ranks by that season's grade: `/season/2026/position/QB`. The season is
 * part of the path so every page can be built ahead of time; older `?season=`
 * links redirect in next.config.mjs.
 */
export function boardHref(position: string | null, season?: number | null): Route {
  if (position === null) return (season == null ? "/players" : `/season/${season}`) as Route;
  return (season == null ? `/position/${position}` : `/season/${season}/position/${position}`) as Route;
}

export function teamHref(abbr: string, season?: number | null, latest?: number): Route {
  return (season == null || season === latest ? `/teams/${abbr}` : `/teams/${abbr}/${season}`) as Route;
}

/** All teams, by Overall without a season and by that season's grade with one. */
export function teamsHref(season?: number | null): Route {
  return (season == null ? "/teams" : `/teams/season/${season}`) as Route;
}
