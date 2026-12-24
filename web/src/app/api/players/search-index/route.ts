import { NextResponse } from "next/server";

import { getSearchIndex, type SearchHit } from "@/lib/data/player";
import { getTeams } from "@/lib/data/team";

/** Everything the search box can find. Built once and served as a file. */
export const dynamic = "force-static";

export async function GET() {
  const [players, teams] = await Promise.all([getSearchIndex(), getTeams()]);
  const teamHits: SearchHit[] = teams.map((t) => ({
    name: t.name,
    href: `/teams/${t.abbr}`,
    team: t.abbr,
    portrait: null,
    position: "Team",
    rating: null,
  }));
  return NextResponse.json([...teamHits, ...players]);
}
