import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";
import type { View } from "@/lib/paths";

/** Seasons with player grades, newest first. */
export const getSeasons = memoizeForBuild(async (): Promise<number[]> => {
  const rows = await sql<{ season: number }[]>`
    SELECT DISTINCT season FROM player_ratings ORDER BY season DESC
  `;
  if (rows.length === 0) throw new Error("player_ratings is empty; run `nflgrades restate`");
  return rows.map((r) => Number(r.season));
});

/** Every season and position that has a leaderboard. */
export const getBoards = memoizeForBuild(
  async (): Promise<{ season: number; position: string }[]> => {
    const rows = await sql<{ season: number; position: string }[]>`
      SELECT DISTINCT season, position FROM season_grades WHERE qualified
      UNION
      SELECT DISTINCT season, 'OL' FROM team_ol_grades WHERE qualified
      ORDER BY season DESC, position
    `;
    return rows.map((r) => ({ season: Number(r.season), position: r.position }));
  },
);

/** Last week included for a season in progress, or null once it is complete. */
export const getThroughWeek = memoizeForBuild(async (season: number): Promise<number | null> => {
  const rows = await sql<{ week: number | null }[]>`
    SELECT max(through_week) AS week FROM season_grades WHERE season = ${season}
  `;
  return rows[0]?.week == null ? null : Number(rows[0].week);
});

/** Halfway through the season. Before this, one season is too little to rank players on. */
const ENOUGH_WEEKS = 9;

/** What lists open on: this season's grades once there are enough games behind them, Overall until then. */
export async function getDefaultView(): Promise<View> {
  const [latest] = await getSeasons();
  const week = await getThroughWeek(latest);
  return week === null || week >= ENOUGH_WEEKS ? latest : "overall";
}
