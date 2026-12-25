import type { Route } from "next";

/** What a list ranks by: Overall, or one season's grades. */
export type View = "overall" | number;

/**
 * A leaderboard. `/position/QB` opens on the default view (`getDefaultView`),
 * `/overall/position/QB` ranks by Overall and `/season/2026/position/QB` by that
 * season's grade. The view is part of the path so every page can be built ahead
 * of time; older `?season=` links redirect in next.config.mjs.
 */
export function boardHref(position: string | null, view?: View): Route {
  const base = view === undefined ? "" : view === "overall" ? "/overall" : `/season/${view}`;
  if (position === null) return (base || "/players") as Route;
  return `${base}/position/${position}` as Route;
}

export function teamHref(abbr: string, season?: number | null, latest?: number): Route {
  return (season == null || season === latest ? `/teams/${abbr}` : `/teams/${abbr}/${season}`) as Route;
}

/** All teams: the default view, by Overall, or by one season's grade. */
export function teamsHref(view?: View): Route {
  if (view === undefined) return "/teams" as Route;
  return (view === "overall" ? "/teams/overall" : `/teams/season/${view}`) as Route;
}
