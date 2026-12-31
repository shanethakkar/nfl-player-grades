import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";
import { GAME_COLUMNS, position } from "@/lib/positions";
import { direction } from "@/lib/scale";

import { type StatValue, toStats } from "./board";
import { toBox, toMore } from "./box";
import { type Game, getGames } from "./games";
import { num, type Person, portraitFor, teamOf } from "./people";
import { getDefaultView } from "./seasons";

export type PlayerSeason = {
  season: number;
  position: string;
  team: string | null;
  grade: number;
  ranked: boolean;
  /** Last week included, for a season in progress. */
  throughWeek: number | null;
  /** Where the season grade placed among ranked players. */
  gradeRank: number | null;
  rating: number | null;
  low: number | null;
  high: number | null;
  ratingRank: number | null;
  /** Players with an Overall at the position that season. */
  ratingField: number;
  /** Players with a ranked season grade at the position that season. */
  field: number;
  /** Seasons the rating rests on. */
  box: Record<string, number | null>;
  /** `beats` is a percent of ranked players; `rank` is his place among `of` of them. */
  stats: Record<string, StatValue & { beats: number; rank: number | null; of: number }>;
  /** Offense only. Empty for everyone else. */
  games: Omit<Game, "season">[];
};

export type PlayerProfile = Person & {
  slug: string;
  /** The team he's on now, which may differ from his latest graded season. */
  birthDate: string | null;
  height: number | null;
  weight: number | null;
  draft: { year: number; round: number | null; pick: number | null } | null;
  seasons: PlayerSeason[];
};

/** Players with at least one graded season: everyone who gets a page. */
export const getPlayerSlugs = memoizeForBuild(async (): Promise<string[]> => {
  const rows = await sql<{ slug: string }[]>`
    SELECT DISTINCT p.slug FROM season_grades JOIN players p USING (player_id) ORDER BY p.slug
  `;
  return rows.map((r) => r.slug);
});

// ---------------------------------------------------------------------------
// Whole-league lookups, read once per build worker. Kept out of
// memoizeForBuild because re-parsing them for every player page is slow.
// ---------------------------------------------------------------------------

function once<T>(load: () => Promise<T>): () => Promise<T> {
  let value: Promise<T> | undefined;
  return () => (value ??= load());
}

/** Sorted z-scores of ranked players, by season and component. */
const peerScores = once(async () => {
  const rows = await sql<{ season: number; name: string; zs: number[] }[]>`
    SELECT c.season, c.component_name AS name, array_agg(c.z_score ORDER BY c.z_score) AS zs
    FROM stat_components c
    JOIN season_grades sg USING (player_id, season)
    WHERE sg.qualified AND c.used_in_composite AND c.z_score IS NOT NULL
    GROUP BY 1, 2
  `;
  return new Map(rows.map((r) => [`${r.season} ${r.name}`, r.zs.map(Number)]));
});

/** Percent of ranked players this score beats, and its rank among them if he is one. */
function against(peers: number[] | undefined, z: number, sign: 1 | -1, ranked: boolean) {
  if (!peers?.length) return { beats: 50, rank: null, of: 0 };
  const worse = peers.filter((p) => p * sign < z * sign).length;
  const same = peers.filter((p) => p === z).length;
  return {
    beats: Math.round((100 * worse) / Math.max(1, peers.length - (same > 0 ? 1 : 0))),
    rank: ranked ? 1 + peers.length - worse - same : null,
    of: peers.length,
  };
}

const HAS_BOX = sql`
  CASE sg.position
    WHEN 'QB' THEN (SELECT to_jsonb(b) FROM qb_season_stats b WHERE b.player_id = sg.player_id AND b.season = sg.season)
    WHEN 'RB' THEN (SELECT to_jsonb(b) FROM skill_player_season_stats b WHERE b.player_id = sg.player_id AND b.season = sg.season)
    WHEN 'WR' THEN (SELECT to_jsonb(b) FROM skill_player_season_stats b WHERE b.player_id = sg.player_id AND b.season = sg.season)
    WHEN 'TE' THEN (SELECT to_jsonb(b) FROM skill_player_season_stats b WHERE b.player_id = sg.player_id AND b.season = sg.season)
    WHEN 'K' THEN (SELECT to_jsonb(b) FROM kicker_stats b WHERE b.player_id = sg.player_id AND b.season = sg.season)
    WHEN 'P' THEN (SELECT to_jsonb(b) FROM punter_stats b WHERE b.player_id = sg.player_id AND b.season = sg.season)
    ELSE (SELECT to_jsonb(b) FROM defensive_player_season_stats b WHERE b.player_id = sg.player_id AND b.season = sg.season)
  END`;

export const getPlayer = memoizeForBuild(async (slug: string): Promise<PlayerProfile | null> => {
  const [p] = await sql`
    SELECT p.*, t.abbr AS team, p.birth_date::text AS born
    FROM players p LEFT JOIN teams t ON t.team_id = p.current_team_id
    WHERE p.slug = ${slug}
  `;
  if (!p) return null;

  const [rows, peers] = await Promise.all([
    sql`
      SELECT sg.season, sg.position, ${teamOf()} AS team, sg.composite_grade, sg.qualified,
             sg.through_week, r.rating, r.rating_low, r.rating_high, r.rating_z,
             ${HAS_BOX} AS box,
             (SELECT count(*) FROM season_grades x
               WHERE x.season = sg.season AND x.position = sg.position AND x.qualified) AS field,
             (SELECT count(*) FROM season_grades x
               WHERE x.season = sg.season AND x.position = sg.position AND x.qualified
                 AND x.composite_grade > sg.composite_grade) AS better_grades,
             (SELECT count(*) FROM player_ratings x
               WHERE x.season = sg.season AND x.position = sg.position
                 AND x.rating > r.rating) AS better_ratings,
             (SELECT count(*) FROM player_ratings x
               WHERE x.season = sg.season AND x.position = sg.position) AS rating_field,
             (SELECT jsonb_agg(jsonb_build_object('name', c.component_name, 'raw', c.raw_value, 'z', c.z_score))
                FROM stat_components c
               WHERE c.player_id = sg.player_id AND c.season = sg.season AND c.used_in_composite) AS components
      FROM season_grades sg
      LEFT JOIN player_ratings r USING (player_id, season, position)
      WHERE sg.player_id = ${p.player_id}
      ORDER BY sg.season DESC, sg.qualified DESC, sg.composite_grade DESC
    `,
    peerScores(),
  ]);
  if (rows.length === 0) return null;

  // Two rows for a season he was graded at two positions: the first is his main one.
  const positionOf = new Map(rows.toReversed().map((r) => [Number(r.season), r.position as string]));
  const plays = [...positionOf.values()].some((x) => x in GAME_COLUMNS);
  const games = plays && p.gsis_id ? await getGames(p.gsis_id, positionOf) : [];

  const seasons = rows.map((r): PlayerSeason => {
    const components: { name: string; raw: number | null; z: number | null }[] = r.components ?? [];
    const stats = toStats(r.position, components);
    return {
      season: Number(r.season),
      position: r.position,
      team: r.team,
      grade: Number(r.composite_grade),
      ranked: r.qualified,
      throughWeek: num(r.through_week),
      gradeRank: r.qualified ? Number(r.better_grades) + 1 : null,
      rating: num(r.rating),
      low: num(r.rating_low),
      high: num(r.rating_high),
      ratingRank: r.rating == null ? null : Number(r.better_ratings) + 1,
      ratingField: Number(r.rating_field),
      field: Number(r.field),
      box: { ...toBox(r.position, r.box), ...toMore(r.position, r.box) },
      games:
        positionOf.get(Number(r.season)) === r.position
          ? games.filter((g) => g.season === Number(r.season)).map(({ week, opponent, cells }) => ({ week, opponent, cells }))
          : [],
      stats: Object.fromEntries(
        components
          .filter((c) => c.name in stats)
          .map((c) => [
            c.name,
            {
              ...stats[c.name],
              ...against(peers.get(`${r.season} ${c.name}`), Number(c.z), direction(r.position, c.name), r.qualified),
            },
          ]),
      ),
    };
  });

  const team = p.team ?? seasons[0].team;
  return {
    id: Number(p.player_id),
    slug,
    name: p.full_name,
    href: `/players/${slug}`,
    team,
    portrait: portraitFor(p.gsis_id, team),
    birthDate: p.born,
    height: num(p.height_inches),
    weight: num(p.weight_lbs),
    draft: p.draft_year
      ? { year: Number(p.draft_year), round: num(p.draft_round), pick: num(p.draft_pick) }
      : null,
    seasons,
  };
});

export type SearchHit = {
  name: string;
  href: string;
  team: string | null;
  portrait: string | null;
  position: string;
  /** What lists open on: this season's grade or Overall. */
  grade: number | null;
};

/** Every player with a page: current players first, best Rating first. */
export const getSearchIndex = memoizeForBuild(async (): Promise<SearchHit[]> => {
  const by = (await getDefaultView()) === "overall" ? "rating" : "grade";
  const rows = await sql`
    SELECT * FROM (
      SELECT DISTINCT ON (p.player_id)
             p.full_name, p.slug, p.gsis_id, sg.position, sg.season, r.rating,
             CASE WHEN sg.qualified THEN sg.composite_grade END AS grade,
             ${teamOf()} AS team
      FROM season_grades sg
      JOIN players p ON p.player_id = sg.player_id
      LEFT JOIN player_ratings r
        ON r.player_id = sg.player_id AND r.season = sg.season AND r.position = sg.position
      ORDER BY p.player_id, sg.season DESC, r.rating DESC NULLS LAST
    ) latest
    ORDER BY season DESC, rating DESC NULLS LAST
  `;
  const newest = rows[0]?.season;
  return rows.map((r) => ({
    name: r.full_name,
    href: `/players/${r.slug}`,
    team: r.team,
    portrait: portraitFor(r.gsis_id, r.team),
    position: position(r.position).tab,
    // An old grade isn't comparable with today's, so only show current ones.
    grade: r.season === newest && r[by] != null ? Math.round(r[by]) : null,
  }));
});
