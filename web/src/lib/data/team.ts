import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";

import { num, type Person, toPerson } from "./people";

export type Team = {
  id: number;
  abbr: string;
  name: string;
  conference: "AFC" | "NFC";
  division: string;
};

export type TeamRow = Team & {
  overall: number;
  offense: number;
  defense: number;
  /** Null early in a season, before any kicker or punter qualifies. */
  specialTeams: number | null;
  rank: number;
  wins: number;
  losses: number;
  ties: number;
  pointDiff: number;
};

export type UnitGrade = { phase: string; position: string; grade: number; rank: number };

export type RosterRow = Person & {
  position: string;
  games: number;
  snaps: number;
  rating: number | null;
  grade: number | null;
  ranked: boolean;
};

export const getTeams = memoizeForBuild(async (): Promise<Team[]> => {
  const rows = await sql`
    SELECT team_id, abbr, name, conference, division FROM teams ORDER BY name
  `;
  return rows.map((r) => ({
    id: Number(r.team_id),
    abbr: r.abbr,
    name: r.name,
    conference: r.conference,
    division: r.division,
  }));
});

/** Seasons with team grades, newest first. */
export const getTeamSeasons = memoizeForBuild(async (): Promise<number[]> => {
  const rows = await sql`SELECT DISTINCT season FROM team_grades ORDER BY season DESC`;
  return rows.map((r) => Number(r.season));
});

/** All 32 teams for a season, best Overall first. */
export const getTeamBoard = memoizeForBuild(async (season: number): Promise<TeamRow[]> => {
  const rows = await sql`
    SELECT t.*, g.overall_grade, g.offense_grade, g.defense_grade, g.st_grade,
           s.wins, s.losses, s.ties, s.point_diff
    FROM team_grades g
    JOIN teams t USING (team_id)
    LEFT JOIN team_season_records s USING (team_id, season)
    WHERE g.season = ${season}
    ORDER BY g.overall_grade DESC
  `;
  return rows.map((r, i) => ({
    id: Number(r.team_id),
    abbr: r.abbr,
    name: r.name,
    conference: r.conference,
    division: r.division,
    overall: Number(r.overall_grade),
    offense: Number(r.offense_grade),
    defense: Number(r.defense_grade),
    specialTeams: num(r.st_grade),
    rank: i + 1,
    wins: Number(r.wins ?? 0),
    losses: Number(r.losses ?? 0),
    ties: Number(r.ties ?? 0),
    pointDiff: Number(r.point_diff ?? 0),
  }));
});

/** How a team graded at each position, with its rank in the league. */
export const getUnits = memoizeForBuild(
  async (teamId: number, season: number): Promise<UnitGrade[]> => {
    const rows = await sql`
      SELECT * FROM (
        SELECT team_id, phase, position, position_grade,
               rank() OVER (PARTITION BY position ORDER BY position_grade DESC) AS rank
        FROM team_grade_components WHERE season = ${season}
      ) x WHERE team_id = ${teamId}
    `;
    return rows.map((r) => ({
      phase: r.phase,
      position: r.position,
      grade: Number(r.position_grade),
      rank: Number(r.rank),
    }));
  },
);

export const getRoster = memoizeForBuild(
  async (teamId: number, season: number): Promise<RosterRow[]> => {
    const rows = await sql`
      SELECT p.player_id, p.full_name, p.slug, p.gsis_id, t.abbr AS team,
             COALESCE(sg.position, ps.position_played) AS position, ps.games,
             ps.snaps_offense + ps.snaps_defense AS snaps, ps.snaps_special,
             sg.composite_grade, COALESCE(sg.qualified, false) AS ranked, r.rating,
             EXISTS (SELECT 1 FROM season_grades x WHERE x.player_id = p.player_id) AS has_page
      FROM player_seasons ps
      JOIN players p USING (player_id)
      JOIN teams t USING (team_id)
      LEFT JOIN LATERAL (
        SELECT * FROM season_grades g
        WHERE g.player_id = ps.player_id AND g.season = ps.season
        ORDER BY g.qualified DESC, g.confidence DESC LIMIT 1
      ) sg ON true
      LEFT JOIN player_ratings r
        ON r.player_id = sg.player_id AND r.season = sg.season AND r.position = sg.position
      WHERE ps.team_id = ${teamId} AND ps.season = ${season}
      ORDER BY r.rating DESC NULLS LAST, snaps DESC NULLS LAST
    `;
    return rows.map((r) => ({
      ...toPerson(r as never, r.has_page),
      position: r.position,
      games: Number(r.games ?? 0),
      snaps: ["K", "P", "LS"].includes(r.position) ? Number(r.snaps_special ?? 0) : Number(r.snaps ?? 0),
      rating: num(r.rating),
      grade: num(r.composite_grade),
      ranked: r.ranked,
    }));
  },
);

/** One team's Overall by season, oldest first. */
export const getTeamHistory = memoizeForBuild(
  async (teamId: number): Promise<{ season: number; overall: number; rank: number }[]> => {
    const rows = await sql`
      SELECT season, overall_grade, rank FROM (
        SELECT team_id, season, overall_grade,
               rank() OVER (PARTITION BY season ORDER BY overall_grade DESC) AS rank
        FROM team_grades
      ) x WHERE team_id = ${teamId} ORDER BY season
    `;
    return rows.map((r) => ({
      season: Number(r.season),
      overall: Number(r.overall_grade),
      rank: Number(r.rank),
    }));
  },
);
