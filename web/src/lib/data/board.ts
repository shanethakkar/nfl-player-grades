import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";
import { direction, zToGrade } from "@/lib/scale";
import { WEIGHTS } from "@/lib/weights";

import { boxTable, toBox } from "./box";
import { num, type Person, teamOf, toPerson } from "./people";

/** A stat in the grade: its plain value, and that value on the grade scale. */
export type StatValue = { value: number; grade: number };

export type BoardRow = Person & {
  /** Overall. Null for an offensive line, or a player without enough snaps lately. */
  rating: number | null;
  low: number | null;
  high: number | null;
  /** This season's grade on its own. */
  grade: number;
  /** Too few snaps this season for a ranked season grade. */
  limited: boolean;
  /** Has a place on this board. Overall keeps a player who has missed time. */
  ranked: boolean;
  rank: number | null;
  box: Record<string, number | null>;
  stats: Record<string, StatValue>;
};

/** What a leaderboard ranks by: Overall, or the season's own grade. */
export type RankBy = "rating" | "grade";

type ComponentRow = { name: string; raw: number | null; z: number | null };

export function toStats(position: string, rows: ComponentRow[]): Record<string, StatValue> {
  const out: Record<string, StatValue> = {};
  for (const c of rows) {
    if (c.raw == null || c.z == null || !(c.name in (WEIGHTS[position] ?? {}))) continue;
    out[c.name] = {
      value: Number(c.raw),
      grade: zToGrade(Number(c.z) * direction(position, c.name)),
    };
  }
  return out;
}

function withRanks(rows: BoardRow[], key: RankBy): BoardRow[] {
  const sorted = [...rows].sort(
    (a, b) => Number(b.ranked) - Number(a.ranked) || (b[key] ?? b.grade) - (a[key] ?? a.grade),
  );
  let rank = 0;
  return sorted.map((r) => ({ ...r, rank: r.ranked ? ++rank : null }));
}

async function lineBoard(season: number): Promise<BoardRow[]> {
  const rows = await sql`
    SELECT t.team_id, t.name, t.abbr, g.composite_grade, g.qualified,
           s.sacks_allowed, s.rush_yards, s.rushes,
           (SELECT jsonb_agg(jsonb_build_object('name', c.component_name, 'raw', c.raw_value, 'z', c.z_score))
              FROM team_ol_components c
             WHERE c.team_id = g.team_id AND c.season = g.season AND c.used_in_composite) AS components
    FROM team_ol_grades g
    JOIN teams t ON t.team_id = g.team_id
    LEFT JOIN team_ol_stats s ON s.team_id = g.team_id AND s.season = g.season
    WHERE g.season = ${season}
  `;
  return withRanks(
    rows.map((r) => ({
      id: Number(r.team_id),
      name: r.name,
      href: `/teams/${r.abbr}/${season}`,
      team: r.abbr,
      portrait: null,
      rating: null,
      low: null,
      high: null,
      grade: Number(r.composite_grade),
      limited: !r.qualified,
      ranked: r.qualified,
      rank: null,
      box: {
        sacks_allowed: num(r.sacks_allowed),
        ypc: r.rushes > 0 ? r.rush_yards / r.rushes : null,
      },
      stats: toStats("OL", r.components ?? []),
    })),
    "grade",
  );
}

/** Everyone graded at a position in a season. */
export const getBoard = memoizeForBuild(
  async (season: number, position: string, by: RankBy): Promise<BoardRow[]> => {
    if (position === "OL") return lineBoard(season);
    const rows = await sql`
      SELECT p.player_id, p.full_name, p.slug, p.gsis_id,
             ${teamOf()} AS team,
             sg.composite_grade, sg.qualified,
             r.rating, r.rating_low, r.rating_high,
             to_jsonb(b) AS box,
             (SELECT jsonb_agg(jsonb_build_object('name', c.component_name, 'raw', c.raw_value, 'z', c.z_score))
                FROM stat_components c
               WHERE c.player_id = sg.player_id AND c.season = sg.season AND c.used_in_composite) AS components
      FROM season_grades sg
      JOIN players p USING (player_id)
      LEFT JOIN player_ratings r
        ON r.player_id = sg.player_id AND r.season = sg.season AND r.position = sg.position
      LEFT JOIN ${boxTable(position)} b ON b.player_id = sg.player_id AND b.season = sg.season
      WHERE sg.season = ${season} AND sg.position = ${position}
    `;
    return withRanks(
      rows.map((r) => ({
        ...toPerson(r as never),
        rating: num(r.rating),
        low: num(r.rating_low),
        high: num(r.rating_high),
        grade: Number(r.composite_grade),
        limited: !r.qualified,
        ranked: by === "rating" ? r.rating != null : r.qualified,
        rank: null,
        box: toBox(position, r.box),
        stats: toStats(position, r.components ?? []),
      })),
      by,
    );
  },
);
