import { sql } from "@/lib/db";

import { num } from "./people";

type Row = Record<string, unknown>;

const BOX_TABLES: Record<string, string> = {
  QB: "qb_season_stats",
  RB: "skill_player_season_stats",
  WR: "skill_player_season_stats",
  TE: "skill_player_season_stats",
  K: "kicker_stats",
  P: "punter_stats",
};

/** The familiar-stats table for a position. */
export function boxTable(position: string) {
  return sql(BOX_TABLES[position] ?? "defensive_player_season_stats");
}

const sum = (...v: unknown[]) => v.reduce<number>((t, x) => t + Number(x ?? 0), 0);
const per = (a: unknown, b: unknown) => (Number(b) > 0 ? Number(a) / Number(b) : null);

/** The extra stats a player page shows in its advanced view, keyed as `more` in `positions.ts`. */
export function toMore(position: string, r: Row | null): Record<string, number | null> {
  if (!r) return {};
  switch (position) {
    case "QB":
      return {
        games: num(r.games),
        attempts: num(r.pass_attempts),
        per_attempt: per(r.pass_yards, r.pass_attempts),
        sacked: num(r.sacks_taken),
        rush_yards: num(r.rush_yards),
        rush_tds: num(r.rush_tds),
      };
    case "RB":
    case "WR":
    case "TE":
      return {
        games: num(r.games),
        carries: num(r.rush_attempts),
        targets: num(r.targets),
        per_catch: per(r.rec_yards, r.receptions),
        per_game: per(r.rec_yards, r.games),
      };
    case "K":
      return {
        games: num(r.games),
        fg_made_50: sum(r.fg_made_50_59, r.fg_made_60_plus),
        extra_points: per(r.pat_made, r.pat_att),
      };
    case "P":
      return { gross: per(r.gross_yards, r.punts), touchbacks: num(r.touchbacks) };
    default:
      return { games: num(r.games), solo: num(r.tackles_solo), forced_fumbles: num(r.forced_fumbles) };
  }
}

/** Box-score stats keyed as in `positions.ts`. */
export function toBox(position: string, r: Row | null): Record<string, number | null> {
  if (!r) return {};
  switch (position) {
    case "QB":
      return {
        yards: num(r.pass_yards),
        tds: num(r.pass_tds),
        ints: num(r.interceptions),
        comp: per(r.pass_completions, r.pass_attempts),
      };
    case "RB":
    case "WR":
    case "TE":
      return {
        rush_yards: num(r.rush_yards),
        ypc: per(r.rush_yards, r.rush_attempts),
        receptions: num(r.receptions),
        rec_yards: num(r.rec_yards),
        tds: sum(r.rush_tds, r.rec_tds),
      };
    case "K":
      return { fg_made: num(r.fg_made), fg_att: num(r.fg_att), fg_long: num(r.fg_long) };
    case "P":
      return { punts: num(r.punts), net: per(r.net_yards, r.punts), inside_20: num(r.inside_20) };
    default:
      return {
        sacks: num(r.sacks),
        qb_hits: num(r.qb_hits),
        tfl: num(r.tackles_for_loss),
        tackles: sum(r.tackles_solo, r.tackle_assists),
        pass_defended: num(r.pass_defended),
        interceptions: num(r.interceptions),
      };
  }
}
