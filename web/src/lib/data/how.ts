import { sql } from "@/lib/db";
import { BANDS } from "@/lib/grade";
import { POSITIONS } from "@/lib/positions";
import { shares } from "@/lib/scale";

import { getBoard } from "./board";
import { type Person, teamOf, toPerson } from "./people";
import { getPlayer, type PlayerSeason } from "./player";

/** Live numbers for the charts on the "How it works" page. */

const bandOf = (grade: number) => BANDS.findIndex((b) => Math.round(grade) >= b.min);

export type Example = Person & { grade: number };

/** How many ranked players have each grade, and a quarterback from each colour band. */
export async function getSpread(season: number) {
  const [counts, quarterbacks] = await Promise.all([
    sql`
      SELECT round(composite_grade)::int AS grade, count(*)::int AS n
      FROM season_grades WHERE season = ${season} AND qualified GROUP BY 1
    `,
    getBoard(season, "QB", "grade"),
  ]);
  // The best known: the highest Overall in the band.
  const known = quarterbacks
    .filter((q) => q.ranked && q.portrait)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  return {
    counts: Object.fromEntries(counts.map((r) => [Number(r.grade), Number(r.n)])) as Record<number, number>,
    examples: BANDS.map((_, i): Example | null => {
      const q = known.find((x) => bandOf(x.grade) === i);
      return q
        ? { id: q.id, name: q.name, href: q.href, team: q.team, portrait: q.portrait, grade: q.grade }
        : null;
    }),
  };
}

/** The good player whose season is furthest from his Overall, with the four seasons behind it. */
export async function getTwoGrades(season: number) {
  const [row] = await sql`
    SELECT p.player_id, p.full_name, p.slug, p.gsis_id, ${teamOf()} AS team
    FROM season_grades sg
    JOIN player_ratings r USING (player_id, season, position)
    JOIN players p USING (player_id)
    WHERE sg.season = ${season} AND sg.qualified AND r.rating >= 80 AND sg.position IN ('QB', 'RB', 'WR', 'TE')
      AND 4 = (
        SELECT count(*) FROM season_grades x
        WHERE x.player_id = sg.player_id AND x.position = sg.position AND x.qualified
          AND x.season BETWEEN sg.season - 3 AND sg.season
      )
    ORDER BY abs(sg.composite_grade - r.rating) DESC LIMIT 1
  `;
  const player = (await getPlayer(row.slug))!;
  const person = toPerson({
    player_id: row.player_id,
    full_name: row.full_name,
    slug: row.slug,
    gsis_id: row.gsis_id,
    team: row.team,
  });
  const seasons: PlayerSeason[] = player.seasons.filter((s) => s.season > season - 4).reverse();
  return { person, seasons };
}

export type Strip = { name: string; share: number; value: number | null; grade: number | null; field: number[] };
export type PositionStrips = { key: string; leader: Person; grade: number; field: number[]; stats: Strip[] };

/** For each position, where every ranked player falls on each stat, and the leader's own marks. */
export async function getStrips(season: number): Promise<PositionStrips[]> {
  const tenth = (v: number) => Math.round(v * 10) / 10;
  return Promise.all(
    POSITIONS.map(async ({ key }) => {
      const ranked = (await getBoard(season, key, "grade")).filter((r) => r.ranked);
      const { id, name, href, team, portrait, grade, stats } = ranked[0];
      return {
        key,
        leader: { id, name, href, team, portrait },
        grade,
        field: ranked.map((r) => tenth(r.grade)),
        stats: shares(key).map(({ name: stat, share }) => ({
          name: stat,
          share,
          value: stats[stat]?.value ?? null,
          grade: stats[stat]?.grade ?? null,
          field: ranked.flatMap((r) => (r.stats[stat] ? [tenth(r.stats[stat].grade)] : [])),
        })),
      };
    }),
  );
}

/** The seasons the grades were tested on. */
export const TESTED = { from: 2023, to: 2025 };

/** The average grade a season later, by the Overall a player finished with. Best first. */
export async function getNextSeasons() {
  const rows = await sql`
    SELECT r.rating, g.composite_grade AS grade
    FROM player_ratings r
    JOIN season_grades g ON g.player_id = r.player_id AND g.position = r.position AND g.season = r.season + 1
    WHERE g.qualified AND g.season BETWEEN ${TESTED.from} AND ${TESTED.to}
  `;
  // Few players get another full season after an Overall under 57, so the last two bands are one.
  const last = BANDS.length - 2;
  return BANDS.slice(0, last + 1).map((b, i) => {
    const grades = rows
      .filter((r) => Math.min(last, bandOf(Number(r.rating))) === i)
      .map((r) => Number(r.grade));
    return {
      label: i === 0 ? `${b.min}+` : i === last ? `under ${BANDS[i - 1].min}` : `${b.min}–${BANDS[i - 1].min - 1}`,
      grade: grades.reduce((t, g) => t + g, 0) / grades.length,
    };
  });
}
