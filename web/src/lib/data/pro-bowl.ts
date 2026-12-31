import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";
import { AVERAGE } from "@/lib/grade";
import { position, POSITIONS } from "@/lib/positions";
import roster from "@/lib/pro-bowl-2026.json";
import { gradeToZ } from "@/lib/scale";
import { WEIGHTS } from "@/lib/weights";

import { type BoardRow, getBoard } from "./board";
import type { Person } from "./people";

/** The season the picks in `pro-bowl-2026.json` were made for. */
export const PRO_BOWL_SEASON = 2026;

type Conference = "AFC" | "NFC";

export type ProBowlStat = {
  name: string;
  value: number;
  /** The stat on its own, on the grade scale. */
  grade: number;
  /** What it adds to or takes from an average starter's 75. */
  points: number;
};

export type ProBowlPlayer = Person & {
  conference: Conference;
  grade: number;
  /** Place at the position, in the league and in his conference. */
  rank: number;
  place: number;
  /**
   * A snub has one of his conference's top grades, as many as it picked, and
   * wasn't picked. Null for everyone else who wasn't.
   */
  status: "pick" | "snub" | null;
  stats: ProBowlStat[];
  box: Record<string, number | null>;
};

export type ProBowlPosition = {
  position: string;
  /** How many the two conferences picked, and how many of those the grades pick too. */
  spots: number;
  match: number;
  /** Everyone ranked at the position, best first. */
  players: ProBowlPlayer[];
  /** Picked here, but not ranked here. */
  elsewhere: { name: string; gradedAt: string | null }[];
};

/** Two players at one position in one conference: the snub, and the pick he'd replace. */
export type Swap = { position: string; conference: Conference; into: ProBowlPlayer; out: ProBowlPlayer };

/** The page carries every player at every position, so it leaves off digits nobody sees. */
const round = (v: number, digits: number) => Number(v.toFixed(digits));

/** Splits the distance from 75 between the stats, so the points add up to the grade. */
function points(position: string, row: BoardRow): ProBowlStat[] {
  const weights = WEIGHTS[position] ?? {};
  const parts = Object.entries(row.stats).map(([name, s]) => ({
    name,
    ...s,
    part: Math.abs(weights[name]) * gradeToZ(s.grade),
  }));
  const total = parts.reduce((t, p) => t + p.part, 0);
  return parts
    .map(({ part, name, value, grade }) => ({
      name,
      value: round(value, 4),
      grade: round(grade, 1),
      points: total === 0 ? 0 : round((part / total) * (row.grade - AVERAGE), 3),
    }))
    .sort((a, b) => Math.abs(weights[b.name]) - Math.abs(weights[a.name]));
}

/**
 * The Pro Bowl against the grades, by position. Linemen, fullbacks and returners
 * have no grade of their own. Linebackers are left out because theirs is the
 * least reliable.
 */
export const getProBowl = memoizeForBuild(async (): Promise<ProBowlPosition[]> => {
  const picks = roster.filter((r) => r.position !== "LB");
  const [ids, teams, boards] = await Promise.all([
    sql`SELECT player_id, gsis_id FROM players WHERE gsis_id IN ${sql(picks.map((r) => r.gsis))}`,
    sql`SELECT abbr, conference FROM teams`,
    Promise.all(
      POSITIONS.filter((p) => p.key !== "OL").map(async ({ key }) => ({
        key: key as string,
        rows: (await getBoard(PRO_BOWL_SEASON, key, "grade")).filter((r) => r.ranked),
      })),
    ),
  ]);
  const idOf = new Map(ids.map((r) => [r.gsis_id as string, Number(r.player_id)]));
  const conferenceOf = new Map(teams.map((t) => [t.abbr as string, t.conference as Conference]));

  return boards
    .filter(({ key }) => picks.some((p) => p.position === key))
    .map(({ key, rows }) => {
      const here = picks
        .filter((p) => p.position === key)
        .map((p) => {
          const id = idOf.get(p.gsis);
          if (id === undefined) throw new Error(`${p.name} is not in the players table`);
          return { ...p, id };
        });
      const seen = { AFC: 0, NFC: 0 };
      const shown = position(key).box;
      const players = rows.map((r): ProBowlPlayer => {
        const conference = conferenceOf.get(r.team ?? "");
        if (!conference) throw new Error(`${r.name} has no conference`);
        const place = ++seen[conference];
        const spots = here.filter((p) => p.conference === conference).length;
        return {
          id: r.id,
          name: r.name,
          href: r.href,
          team: r.team,
          portrait: r.portrait,
          conference,
          grade: r.grade,
          rank: r.rank!,
          place,
          status: here.some((p) => p.id === r.id) ? "pick" : place <= spots ? "snub" : null,
          stats: points(key, r),
          box: Object.fromEntries(shown.map((b) => [b.key, r.box[b.key] ?? null])),
        };
      });
      return {
        position: key,
        spots: here.length,
        match: here.length - players.filter((p) => p.status === "snub").length,
        players,
        elsewhere: here
          .filter((p) => !players.some((x) => x.id === p.id))
          .map((p) => ({
            name: p.name,
            gradedAt: boards.find((b) => b.key !== key && b.rows.some((r) => r.id === p.id))?.key ?? null,
          })),
      };
    });
});

const KICKING = ["K", "P"];

/** The highest-graded snub for the lowest-graded pick, then the next pair, widest gap first. */
export function getSwaps(positions: ProBowlPosition[]): Swap[] {
  return positions
    .filter((p) => !KICKING.includes(p.position))
    .flatMap(({ position, players }) =>
      (["AFC", "NFC"] as const).flatMap((conference) => {
        const mine = players.filter((p) => p.conference === conference);
        const out = mine.filter((p) => p.status === "pick").reverse();
        return mine
          .filter((p) => p.status === "snub")
          .flatMap((into, i) => (out[i] && out[i].grade < into.grade ? [{ position, conference, into, out: out[i] }] : []));
      }),
    )
    .sort((a, b) => b.into.grade - b.out.grade - (a.into.grade - a.out.grade));
}

/** The best snub at each position, best grade first. */
export function topSnubs(positions: ProBowlPosition[]) {
  return positions
    .filter((p) => !KICKING.includes(p.position))
    .flatMap(({ position, players }) => {
      const best = players.find((p) => p.status === "snub");
      return best ? [{ ...best, position }] : [];
    })
    .sort((a, b) => b.grade - a.grade);
}
