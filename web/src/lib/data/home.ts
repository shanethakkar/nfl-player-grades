import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";
import { POSITIONS } from "@/lib/positions";

import { type BoardRow, getBoard, type RankBy } from "./board";
import { type Person, toPerson } from "./people";

export type Leader = BoardRow & { position: string };

/** The best at every position by `by`, in the site's position order. */
export const getLeaders = memoizeForBuild(
  async (season: number, count: number, by: RankBy): Promise<{ position: string; players: BoardRow[] }[]> => {
    const boards = await Promise.all(POSITIONS.map((p) => getBoard(season, p.key, by)));
    return POSITIONS.map((p, i) => ({
      position: p.key as string,
      players: boards[i].filter((r) => r.ranked).slice(0, count),
    })).filter((l) => l.players.length > 0);
  },
);

export type Mover = Person & { position: string; before: number; now: number };

/**
 * Biggest changes in Overall among players who played enough in both seasons. Overall,
 * not season grades: a season grade can jump on luck alone.
 */
export const getMovers = memoizeForBuild(
  async (season: number, count: number): Promise<{ up: Mover[]; down: Mover[] }> => {
    const rows = await sql`
      SELECT p.player_id, p.full_name, p.slug, p.gsis_id, sg.team_abbr AS team, a.position,
             b.rating AS before, a.rating AS now
      FROM player_ratings a
      JOIN player_ratings b
        ON b.player_id = a.player_id AND b.position = a.position AND b.season = a.season - 1
      JOIN season_grades sg
        ON sg.player_id = a.player_id AND sg.position = a.position AND sg.season = a.season
      JOIN players p ON p.player_id = a.player_id
      WHERE a.season = ${season} AND a.ranked AND b.ranked AND a.position NOT IN ('K', 'P')
      ORDER BY a.rating - b.rating DESC
    `;
    const movers = rows.map((r) => ({
      ...toPerson(r as never),
      position: r.position,
      before: Number(r.before),
      now: Number(r.now),
    }));
    return { up: movers.slice(0, count), down: movers.slice(-count).reverse() };
  },
);

/** The best players across positions. Kickers, punters and lines have their own lists. */
export const getTopPlayers = memoizeForBuild(
  async (season: number, count: number, by: RankBy): Promise<Leader[]> => {
    const keys = POSITIONS.map((p) => p.key).filter((k) => !["OL", "K", "P"].includes(k));
    const boards = await Promise.all(keys.map((k) => getBoard(season, k, by)));
    return boards
      .flatMap((rows, i) => rows.map((r) => ({ ...r, position: keys[i] as string })))
      .filter((r) => r.ranked && r[by] != null)
      .sort((a, b) => b[by]! - a[by]!)
      .slice(0, count);
  },
);
