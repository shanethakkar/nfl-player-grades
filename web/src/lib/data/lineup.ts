import { memoizeForBuild } from "@/lib/build-memo";
import { sql } from "@/lib/db";

import { num, type Person, toPerson } from "./people";

/** A starter on the field. */
export type Starter = Person & {
  spot: string;
  /** His grade for the season being shown. */
  grade: number | null;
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
  grade: number | null;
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
             t.abbr AS team, g.composite_grade,
             EXISTS (SELECT 1 FROM season_grades x WHERE x.player_id = p.player_id) AS has_page
      FROM depth_charts dc
      JOIN teams t USING (team_id)
      JOIN players p USING (player_id)
      LEFT JOIN LATERAL (
        SELECT composite_grade FROM season_grades sg
        WHERE sg.player_id = p.player_id AND sg.season = dc.season
        ORDER BY sg.qualified DESC, sg.confidence DESC LIMIT 1
      ) g ON true
      WHERE dc.team_id = ${teamId} AND dc.season = ${season} AND dc.week = 99
      ORDER BY dc.depth_order, g.composite_grade DESC NULLS LAST
    `;
    if (rows.length === 0) return null;
    const depth: DepthRow[] = rows.map((r) => ({
      ...toPerson(r as never, r.has_page),
      label: r.label,
      depth: Number(r.depth_order),
      grade: num(r.composite_grade),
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
            grade: d.grade,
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
