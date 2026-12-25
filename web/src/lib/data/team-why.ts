import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";

import type { TeamRow } from "./team";

/** Points better or worse than an average team, and the parts that add up to it. */
export type Breakdown = {
  points: number;
  offense: number;
  defense: number;
  specialTeams: number;
  /** A quarterback change worth showing on its own. Smaller ones are part of offense. */
  change: { points: number; starter: string; replaced: string[] } | null;
  /** The biggest part of any team's rating, so bars share one scale. */
  largest: number;
};

export type TeamStat = {
  label: string;
  offense: { value: string; rank: number };
  defense: { value: string; rank: number };
};

/** A quarterback change gets its own bar from this many points up. Below it, it counts as offense. */
const NOTABLE_CHANGE = 1;
/** What a dropback from last season counts for in a rating, next to one from this season (ADR-0039). */
const LAST_SEASON_WEIGHT = 0.2;
/** The share of dropbacks that makes a replaced quarterback worth naming. */
const NAMED_SHARE = 0.2;

/** Rounds to tenths so the parts still add up to the rounded total. */
export function roundParts(values: number[], total: number): number[] {
  const tenths = values.map((v) => Math.floor(v * 10));
  let left = Math.round(total * 10) - tenths.reduce((a, b) => a + b, 0);
  const order = values.map((v, i) => [v * 10 - tenths[i], i]).sort((a, b) => b[0] - a[0]);
  for (let i = 0; left > 0; i++, left--) tenths[order[i % order.length][1]] += 1;
  return tenths.map((t) => t / 10);
}

/** Why each team has its Overall, by team id. */
export const getBreakdowns = memoizeForBuild(async (season: number): Promise<Record<number, Breakdown>> => {
  const [ratings, dropbacks] = await Promise.all([
    sql`
      SELECT r.*, p.full_name AS quarterback, p.gsis_id
      FROM team_ratings r LEFT JOIN players p ON p.player_id = r.quarterback_id
      WHERE r.season = ${season}
    `,
    sql`
      SELECT a.team_id, d.gsis_id, p.full_name, sum(d.n)::float AS n
      FROM (
        SELECT posteam, COALESCE(passer_player_id, rusher_player_id) AS gsis_id,
               count(*) * CASE WHEN season = ${season} THEN 1 ELSE ${LAST_SEASON_WEIGHT}::float END AS n
        FROM plays
        WHERE season IN (${season}, ${season - 1}) AND season_type = 'REG' AND qb_dropback AND down IS NOT NULL
        GROUP BY 1, 2, season
      ) d
      JOIN team_aliases a ON a.alias = d.posteam
      JOIN players p USING (gsis_id)
      GROUP BY 1, 2, 3
      ORDER BY n DESC
    `,
  ]);

  const replaced = (teamId: number, starter: string) => {
    const all = dropbacks.filter((d) => Number(d.team_id) === teamId);
    const total = all.reduce((sum, d) => sum + Number(d.n), 0);
    return all.filter((d) => d.gsis_id !== starter && Number(d.n) >= NAMED_SHARE * total).slice(0, 2);
  };

  const rows = ratings.map((r) => {
    const change = Number(r.quarterback_points);
    const before = Math.round(Math.abs(change) * 10) / 10 >= NOTABLE_CHANGE && r.gsis_id ? replaced(Number(r.team_id), r.gsis_id) : [];
    const named = before.length > 0;
    const values = [
      Number(r.offense_points) + (named ? 0 : change),
      Number(r.defense_points),
      Number(r.st_points),
      ...(named ? [change] : []),
    ];
    const parts = roundParts(values, Number(r.points));
    return {
      id: Number(r.team_id),
      points: Math.round(Number(r.points) * 10) / 10,
      offense: parts[0],
      defense: parts[1],
      specialTeams: parts[2],
      change: named
        ? { points: parts[3], starter: r.quarterback as string, replaced: before.map((b) => b.full_name as string) }
        : null,
    };
  });
  const largest = Math.max(
    ...rows.flatMap((r) => [r.offense, r.defense, r.specialTeams, r.change?.points ?? 0].map(Math.abs)),
  );
  return Object.fromEntries(rows.map(({ id, ...r }) => [id, { ...r, largest }]));
});

type Side = { yards: number; plays: number; turnovers: number };
type Sides = Record<number, Side>;

/** Yards, plays and turnovers for every team, with the ball and against it. */
const getTotals = memoizeForBuild(async (season: number) => {
  const [yards, turnovers] = await Promise.all([
    sql`
      SELECT o.team_id AS offense, d.team_id AS defense, sum(yards_gained)::int AS yards, count(*)::int AS plays
      FROM plays
      JOIN team_aliases o ON o.alias = posteam
      JOIN team_aliases d ON d.alias = defteam
      WHERE season = ${season} AND season_type = 'REG' AND down IS NOT NULL
        AND play_type IN ('pass', 'run', 'qb_kneel', 'qb_spike')
      GROUP BY 1, 2
    `,
    // A fumble on a punt, a blocked kick or an interception return is lost by the team without the snap.
    sql`
      SELECT l.team_id AS lost, w.team_id AS won, sum(n)::int AS n
      FROM (
        SELECT posteam AS lost, defteam AS won, count(*) AS n
        FROM plays
        WHERE season = ${season} AND season_type = 'REG' AND interception AND down IS NOT NULL
        GROUP BY 1, 2
        UNION ALL
        SELECT CASE WHEN returned THEN defteam ELSE posteam END,
               CASE WHEN returned THEN posteam ELSE defteam END, count(*)
        FROM (
          SELECT posteam, defteam, play_type IN ('punt', 'field_goal') OR COALESCE(interception, false) AS returned
          FROM plays WHERE season = ${season} AND season_type = 'REG' AND fumble_lost
        ) f
        GROUP BY 1, 2
      ) t
      JOIN team_aliases l ON l.alias = t.lost
      JOIN team_aliases w ON w.alias = t.won
      GROUP BY 1, 2
    `,
  ]);
  const offense: Sides = {};
  const defense: Sides = {};
  const side = (all: Sides, id: number) => (all[id] ??= { yards: 0, plays: 0, turnovers: 0 });
  for (const r of yards) {
    for (const s of [side(offense, Number(r.offense)), side(defense, Number(r.defense))]) {
      s.yards += Number(r.yards);
      s.plays += Number(r.plays);
    }
  }
  for (const r of turnovers) {
    side(offense, Number(r.lost)).turnovers += Number(r.n);
    side(defense, Number(r.won)).turnovers += Number(r.n);
  }
  return { offense, defense };
});

/** The numbers fans already know, each ranked with 1 as the best in the league. */
export async function getTeamStats(teamId: number, season: number, board: TeamRow[]): Promise<TeamStat[]> {
  const { offense, defense } = await getTotals(season);
  const played = board.filter((t) => t.games > 0 && offense[t.id] && defense[t.id]);
  if (!played.some((t) => t.id === teamId)) return [];

  const ranked = (get: (t: TeamRow) => number, best: "high" | "low", digits = 1) => {
    const values = played.map((t) => ({ id: t.id, v: get(t) }));
    const mine = values.find((x) => x.id === teamId)!.v;
    const better = values.filter((x) => (best === "high" ? x.v > mine + 1e-9 : x.v < mine - 1e-9));
    return { value: mine.toFixed(digits), rank: 1 + better.length };
  };
  const perPlay = (all: Sides) => (t: TeamRow) => all[t.id].yards / all[t.id].plays;
  const perGame = (all: Sides) => (t: TeamRow) => all[t.id].turnovers / t.games;
  const total = (all: Sides) => String(all[teamId].turnovers);

  return [
    {
      label: "Points per game",
      offense: ranked((t) => t.pointsFor / t.games, "high"),
      defense: ranked((t) => t.pointsAgainst / t.games, "low"),
    },
    {
      label: "Yards per play",
      offense: ranked(perPlay(offense), "high"),
      defense: ranked(perPlay(defense), "low"),
    },
    {
      // Totals read better, but the rank is per game because of byes.
      label: "Turnovers",
      offense: { ...ranked(perGame(offense), "low"), value: total(offense) },
      defense: { ...ranked(perGame(defense), "high"), value: total(defense) },
    },
  ];
}
