import { sql } from "@/lib/db";
import portraits from "@/lib/portraits.json";

const PORTRAITS: Record<string, string> = portraits;

/** What every list on the site needs to show a player (or an offensive line). */
export type Person = {
  id: number;
  name: string;
  /** Null for a player with no page of his own. */
  href: string | null;
  team: string | null;
  /** Path to the pixel portrait, or null when there isn't one. */
  portrait: string | null;
};

type PersonRow = {
  player_id: number;
  full_name: string;
  slug: string | null;
  team: string | null;
  gsis_id: string | null;
};

/**
 * A portrait shows the jersey a player wore when it was drawn, so it is only
 * used while he is still on that team.
 */
export function portraitFor(gsisId: string | null, team: string | null): string | null {
  if (!gsisId || !team || PORTRAITS[gsisId] !== team) return null;
  return `/portraits/${gsisId}.webp`;
}

export function toPerson(r: PersonRow, hasPage = true): Person {
  return {
    id: Number(r.player_id),
    name: r.full_name,
    href: hasPage && r.slug ? `/players/${r.slug}` : null,
    team: r.team,
    portrait: portraitFor(r.gsis_id, r.team),
  };
}

/**
 * SQL for the team a graded season belongs to, given `season_grades sg`.
 * Grades from before 2018 don't store it, so fall back to the roster.
 */
export const teamOf = () => sql`
  COALESCE(sg.team_abbr, (
    SELECT t.abbr FROM player_seasons ps JOIN teams t USING (team_id)
    WHERE ps.player_id = sg.player_id AND ps.season = sg.season
    ORDER BY ps.games DESC LIMIT 1
  ))`;

export const num = (v: unknown): number | null => (v == null ? null : Number(v));
