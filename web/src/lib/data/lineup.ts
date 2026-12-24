import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";

import { num, type Person, toPerson } from "./people";

/** A starter on the field. */
export type Starter = Person & {
  spot: string;
  rating: number | null;
  /** The season the rating is from, when it isn't the one being shown. */
  ratingFrom: number | null;
};

export type Lineup = {
  receivers: Starter[];
  line: Starter[];
  tightEnd: Starter | null;
  quarterback: Starter | null;
  runningBack: Starter | null;
  front: Starter[];
  linebackers: Starter[];
  corners: Starter[];
  safeties: Starter[];
  kicker: Starter | null;
  punter: Starter | null;
};

type DepthRow = Person & {
  label: string;
  depth: number;
  rating: number | null;
  ratingSeason: number | null;
};

// Teams label the same job differently, and what a DE or OLB is depends on
// the front: in a 4-3 the ends rush the passer; in a 3-4 the outside
// linebackers do, and the ends play inside.
const LABELS = {
  base43: {
    edge: ["DE", "LDE", "RDE", "EDGE", "RUSH"],
    inside: ["DT", "LDT", "RDT", "NT", "DL"],
    linebacker: ["LB", "MLB", "MIKE", "ILB", "LILB", "RILB", "WLB", "WILL", "SLB", "SAM", "OLB", "LOLB", "ROLB"],
  },
  base34: {
    edge: ["WLB", "SLB", "OLB", "LOLB", "ROLB", "EDGE", "RUSH"],
    inside: ["DE", "LDE", "RDE", "NT", "DT", "LDT", "RDT", "DL"],
    linebacker: ["LB", "MLB", "MIKE", "ILB", "LILB", "RILB"],
  },
};

export const getLineup = memoizeForBuild(
  async (teamId: number, season: number): Promise<Lineup | null> => {
    // Week 99 is the latest depth chart: today's for a season in progress,
    // the last one for a finished season.
    const rows = await sql`
      SELECT dc.position AS label, dc.depth_order, p.player_id, p.full_name, p.slug, p.gsis_id,
             t.abbr AS team, r.rating, r.season AS rating_season,
             EXISTS (SELECT 1 FROM season_grades x WHERE x.player_id = p.player_id) AS has_page
      FROM depth_charts dc
      JOIN teams t USING (team_id)
      JOIN players p USING (player_id)
      LEFT JOIN LATERAL (
        SELECT rating, season FROM player_ratings pr
        WHERE pr.player_id = p.player_id AND pr.season BETWEEN ${season - 1} AND ${season}
        ORDER BY pr.season DESC, pr.ranked DESC, pr.rating DESC LIMIT 1
      ) r ON true
      WHERE dc.team_id = ${teamId} AND dc.season = ${season} AND dc.week = 99
      ORDER BY dc.depth_order, r.rating DESC NULLS LAST
    `;
    if (rows.length === 0) return null;
    const depth: DepthRow[] = rows.map((r) => ({
      ...toPerson(r as never, r.has_page),
      label: r.label,
      depth: Number(r.depth_order),
      rating: num(r.rating),
      ratingSeason: num(r.rating_season),
    }));

    const placed = new Set<number>();
    /** The next `n` unplaced players listed at any of these labels. */
    const take = (labels: string[], n: number, spot: string): Starter[] =>
      depth
        .filter((d) => labels.includes(d.label) && !placed.has(d.id))
        .filter((d, i, all) => all.findIndex((x) => x.id === d.id) === i)
        .slice(0, n)
        .map((d) => {
          placed.add(d.id);
          return {
            id: d.id,
            name: d.name,
            href: d.href,
            team: d.team,
            portrait: d.portrait,
            spot,
            rating: d.rating,
            ratingFrom: d.ratingSeason === season ? null : d.ratingSeason,
          };
        });
    const one = (labels: string[], spot: string) => take(labels, 1, spot)[0] ?? null;

    const quarterback = one(["QB"], "QB");
    const runningBack = one(["RB", "HB"], "RB");
    const receivers = take(["WR", "LWR", "RWR", "SWR"], 3, "WR");
    const tightEnd = one(["TE"], "TE");
    const line = ["LT", "LG", "C", "RG", "RT"].flatMap((l) => take([l], 1, l));

    const outside = [one(["LCB"], "CB") ?? one(["CB"], "CB"), one(["RCB"], "CB") ?? one(["CB"], "CB")];
    const nickel = one(["NCB", "NB", "NKL", "DB"], "Slot");
    const corners = [outside[0], nickel, outside[1]].filter((c) => c !== null);
    const safeties = [
      one(["FS"], "FS") ?? one(["S", "SAF"], "S"),
      one(["SS"], "SS") ?? one(["S", "SAF"], "S"),
    ].filter((s) => s !== null);

    const has = (label: string) => depth.some((d) => d.label === label);
    const is34 = has("NT") && !has("DT") && !has("LDT") && !has("RDT");
    const labels = is34 ? LABELS.base34 : LABELS.base43;
    const edges = take(labels.edge, 2, "Edge");
    const inside = take(labels.inside, 2, "DL");
    const front = [edges[0], ...inside, edges[1]].filter(Boolean);
    // Eleven on defense: a slot corner replaces the third linebacker.
    const linebackers = take(labels.linebacker, nickel ? 2 : 3, "LB");

    return {
      quarterback,
      runningBack,
      receivers,
      tightEnd,
      line,
      front,
      linebackers,
      corners,
      safeties,
      kicker: one(["K", "PK"], "K"),
      punter: one(["P"], "P"),
    };
  },
);
