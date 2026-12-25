import { NextResponse } from "next/server";

import { getLeaders } from "@/lib/data/home";
import { getDefaultView, getSeasons, getThroughWeek } from "@/lib/data/seasons";

export const dynamic = "force-static";

/**
 * The top four at each position. The homepage of shanethakkar.com reads this
 * (`lib/nflGrades.ts` there), so keep the shape: `grade` is the one
 * lists open on, and `by` says which that is.
 */
export async function GET() {
  const [[season], view] = await Promise.all([getSeasons(), getDefaultView()]);
  const by = view === "overall" ? "rating" : "grade";
  const [throughWeek, leaders] = await Promise.all([getThroughWeek(season), getLeaders(season, 4, by)]);
  return NextResponse.json({
    season,
    throughWeek,
    by: view === "overall" ? "overall" : "season",
    positions: leaders.map((l) => ({
      key: l.position,
      players: l.players.map((p) => ({
        name: p.name,
        team: p.team ?? "",
        grade: Number((p[by] ?? p.grade).toFixed(1)),
      })),
    })),
  });
}
