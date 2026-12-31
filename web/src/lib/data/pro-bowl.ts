import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";
import { POSITIONS } from "@/lib/positions";
import roster from "@/lib/pro-bowl-2026.json";

import { getBoard } from "./board";
import { type Person, toPerson } from "./people";

/** The season the picks in `pro-bowl-2026.json` were made for. */
export const PRO_BOWL_SEASON = 2026;

type Conference = "AFC" | "NFC";

export type ProBowlPlayer = Person & {
  conference: Conference;
  /** Null if he hasn't played enough to have one. */
  grade: number | null;
  /** Place in his conference at the position. Null if he isn't ranked there. */
  place: number | null;
  /** The position he is graded at, when it isn't the one he was picked at. */
  gradedAt: string | null;
  /** Best at the position in the whole league. */
  first: boolean;
};

export type ProBowlPosition = {
  position: string;
  /** How many the two conferences picked. */
  spots: number;
  /** High enough in the grades, not picked. */
  gradesOnly: ProBowlPlayer[];
  both: ProBowlPlayer[];
  proBowlOnly: ProBowlPlayer[];
};

/**
 * The Pro Bowl against the grades, by position. Where a conference picked three
 * quarterbacks, the grades pick its three highest-graded ones. Linemen, fullbacks
 * and special teamers other than kickers and punters have no grade of their own,
 * so they are left out.
 */
export const getProBowl = memoizeForBuild(async (): Promise<ProBowlPosition[]> => {
  const [people, teams, boards] = await Promise.all([
    sql`
      SELECT p.player_id, p.full_name, p.slug, p.gsis_id,
             (SELECT t.abbr FROM player_seasons ps JOIN teams t USING (team_id)
               WHERE ps.player_id = p.player_id AND ps.season = ${PRO_BOWL_SEASON}
               ORDER BY ps.games DESC LIMIT 1) AS team
      FROM players p
      WHERE p.gsis_id IN ${sql(roster.map((r) => r.gsis))}
    `,
    sql`SELECT abbr, conference FROM teams`,
    Promise.all(
      POSITIONS.filter((p) => roster.some((r) => r.position === p.key)).map(async ({ key }) => ({
        key: key as string,
        rows: await getBoard(PRO_BOWL_SEASON, key, "grade"),
      })),
    ),
  ]);
  const byGsis = new Map(people.map((r) => [r.gsis_id as string, toPerson(r as never)]));
  const conferenceOf = new Map(teams.map((t) => [t.abbr as string, t.conference as Conference]));

  return boards.map(({ key, rows }) => {
    const ranked = rows.filter((r) => r.ranked);
    const out: ProBowlPosition = { position: key, spots: 0, gradesOnly: [], both: [], proBowlOnly: [] };
    for (const conference of ["AFC", "NFC"] as const) {
      const list = ranked.filter((r) => r.team && conferenceOf.get(r.team) === conference);
      const player = (p: Person, grade: number | null, gradedAt: string | null = null): ProBowlPlayer => ({
        id: p.id,
        name: p.name,
        href: p.href,
        team: p.team,
        portrait: p.portrait,
        conference,
        grade,
        place: list.findIndex((r) => r.id === p.id) + 1 || null,
        gradedAt,
        first: ranked[0]?.id === p.id,
      });
      const picked = roster
        .filter((r) => r.position === key && r.conference === conference)
        .map((pick) => {
          const person = byGsis.get(pick.gsis);
          if (!person) throw new Error(`${pick.name} is not in the players table`);
          // The Pro Bowl files some players under a different position than the grades do.
          const home = [key, ...boards.map((b) => b.key)].find((k) =>
            boards.some((b) => b.key === k && b.rows.some((r) => r.id === person.id)),
          );
          const row = boards.find((b) => b.key === home)?.rows.find((r) => r.id === person.id);
          return player(row ?? person, row?.grade ?? null, home && home !== key ? home : null);
        });
      const spots = picked.length;
      const agreed = (p: ProBowlPlayer) => p.place !== null && p.place <= spots;
      out.spots += spots;
      out.both.push(...picked.filter(agreed));
      out.proBowlOnly.push(...picked.filter((p) => !agreed(p)));
      out.gradesOnly.push(
        ...list.slice(0, spots).filter((r) => !picked.some((p) => p.id === r.id)).map((r) => player(r, r.grade)),
      );
    }
    for (const group of [out.gradesOnly, out.both, out.proBowlOnly]) {
      group.sort((a, b) => (b.grade ?? 0) - (a.grade ?? 0));
    }
    return out;
  });
});

export type Snub = ProBowlPlayer & { position: string; grade: number };

/** The best at each position in the league, where he wasn't picked. */
export function topSnubs(positions: ProBowlPosition[]): Snub[] {
  return positions
    .flatMap(({ position, gradesOnly }) =>
      gradesOnly.filter((p) => p.first).map((p) => ({ ...p, position, grade: p.grade ?? 0 })),
    )
    .sort((a, b) => b.grade - a.grade);
}
