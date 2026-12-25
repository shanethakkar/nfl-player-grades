import { sql } from "@/lib/db";
import { signed } from "@/lib/signed";

/** One game, with its numbers in the order of `GAME_COLUMNS` for the player's position. */
export type Game = { season: number; week: number; opponent: string; cells: string[] };

const rate = (total: unknown, n: unknown, show: (v: number) => string) =>
  Number(n) > 0 ? show(Number(total) / Number(n)) : "–";
const epa = (v: number) => signed(v, 2);
const percent = (v: number) => `${Math.round(v * 100)}%`;

/**
 * Regular-season games from play-by-play, oldest first. Yards on a lateral count for
 * whoever was thrown the ball, so a few totals differ slightly from the official ones.
 *
 * Expected points and success follow the grades: no garbage time, kneels, botched
 * snaps or two-point tries (`pipeline/src/nfl_grades/grading/filters.py`).
 */
export async function getGames(gsisId: string, positionOf: Map<number, string>): Promise<Game[]> {
  const rows = await sql`
    WITH mine AS (
      SELECT *,
             COALESCE(passer_player_id = ${gsisId}, false) AS passer,
             COALESCE(rusher_player_id = ${gsisId}, false) AS runner,
             COALESCE(receiver_player_id = ${gsisId}, false) AS target,
             epa IS NOT NULL AND NOT (
               (qtr >= 4 AND ABS(score_differential) > 21)
               OR (qtr = 4 AND game_seconds_remaining < 300 AND ABS(score_differential) > 14)
             ) AS counts,
             COALESCE(aborted_play, false) AS botched
      FROM plays
      WHERE season_type = 'REG' AND play_type <> 'no_play' AND NOT COALESCE(two_point_attempt, false)
        AND (passer_player_id = ${gsisId} OR rusher_player_id = ${gsisId} OR receiver_player_id = ${gsisId})
    ), marked AS (
      SELECT *,
             (passer OR runner) AND qb_dropback AND NOT botched AND counts AS dropback,
             runner AND rush_attempt AND NOT COALESCE(qb_kneel, false) AND NOT COALESCE(qb_scramble, false) AND counts AS run,
             target AND pass_attempt AND counts AS thrown
      FROM mine
    )
    SELECT m.season, m.week, o.abbr AS opponent, bool_or(a.team_id = h.team_id) AS home,
           count(*) FILTER (WHERE passer AND pass_attempt AND NOT sack) AS attempts,
           count(*) FILTER (WHERE passer AND complete_pass) AS completions,
           COALESCE(sum(yards_gained) FILTER (WHERE passer AND complete_pass), 0) AS pass_yards,
           count(*) FILTER (WHERE passer AND pass_touchdown) AS pass_tds,
           count(*) FILTER (WHERE passer AND interception) AS ints,
           count(*) FILTER (WHERE passer AND sack) AS sacks,
           count(*) FILTER (WHERE runner AND (rush_attempt OR qb_kneel)) AS carries,
           COALESCE(sum(yards_gained) FILTER (WHERE runner AND (rush_attempt OR qb_kneel)), 0) AS rush_yards,
           count(*) FILTER (WHERE runner AND rush_touchdown) AS rush_tds,
           count(*) FILTER (WHERE target AND pass_attempt) AS targets,
           count(*) FILTER (WHERE target AND complete_pass) AS catches,
           COALESCE(sum(yards_gained) FILTER (WHERE target AND complete_pass), 0) AS rec_yards,
           count(*) FILTER (WHERE target AND pass_touchdown) AS rec_tds,
           avg(air_yards) FILTER (WHERE target AND pass_attempt) AS depth,
           count(*) FILTER (WHERE dropback) AS dropbacks,
           sum(success::int) FILTER (WHERE dropback) AS dropback_success,
           count(*) FILTER (WHERE dropback OR (run AND NOT botched)) AS qb_plays,
           sum(epa) FILTER (WHERE dropback OR (run AND NOT botched)) AS qb_epa,
           count(*) FILTER (WHERE run) AS runs,
           sum(epa) FILTER (WHERE run) AS run_epa,
           sum(success::int) FILTER (WHERE run) AS run_success,
           count(*) FILTER (WHERE thrown) AS throws,
           sum(epa) FILTER (WHERE thrown) AS throw_epa,
           sum(success::int) FILTER (WHERE thrown) AS throw_success
    FROM marked m
    JOIN team_aliases oa ON oa.alias = m.defteam
    JOIN teams o ON o.team_id = oa.team_id
    JOIN team_aliases a ON a.alias = m.posteam
    JOIN team_aliases h ON h.alias = m.home_team
    GROUP BY m.season, m.week, o.abbr
    ORDER BY m.season, m.week
  `;
  return rows.flatMap((r) => {
    const position = positionOf.get(Number(r.season));
    const n = (key: string) => String(Number(r[key]));
    let cells: string[];
    if (position === "QB") {
      cells = [
        `${n("completions")}/${n("attempts")}`,
        n("pass_yards"),
        n("pass_tds"),
        n("ints"),
        n("sacks"),
        n("rush_yards").replace("-", "−"),
        n("rush_tds"),
        rate(r.qb_epa, r.qb_plays, epa),
        rate(r.dropback_success, r.dropbacks, percent),
      ];
    } else if (position === "RB") {
      cells = [
        n("carries"),
        n("rush_yards").replace("-", "−"),
        n("targets"),
        n("catches"),
        n("rec_yards").replace("-", "−"),
        String(Number(r.rush_tds) + Number(r.rec_tds)),
        rate(r.run_epa, r.runs, epa),
        rate(r.run_success, r.runs, percent),
      ];
    } else if (position === "WR" || position === "TE") {
      if (Number(r.targets) === 0) return [];
      cells = [
        n("targets"),
        n("catches"),
        n("rec_yards").replace("-", "−"),
        n("rec_tds"),
        r.depth == null ? "–" : Number(r.depth).toFixed(1).replace("-", "−"),
        rate(r.throw_epa, r.throws, epa),
        rate(r.throw_success, r.throws, percent),
      ];
    } else {
      return [];
    }
    return [{ season: Number(r.season), week: Number(r.week), opponent: `${r.home ? "" : "@"}${r.opponent}`, cells }];
  });
}
