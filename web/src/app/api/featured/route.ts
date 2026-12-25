import { NextResponse } from "next/server";

import { getLeaders } from "@/lib/data/home";
import { getSeasons, getThroughWeek } from "@/lib/data/seasons";

export const dynamic = "force-static";

/**
 * The top four at each position. The homepage of shanethakkar.com reads this
 * (`lib/nflGrades.ts` there), so keep the shape: `grade` is Overall, or the
 * unit's season grade for offensive lines.
 */
export async function GET() {
  const [season] = await getSeasons();
  const [throughWeek, leaders] = await Promise.all([getThroughWeek(season), getLeaders(season, 4, "rating")]);
  return NextResponse.json({
    season,
    throughWeek,
    positions: leaders.map((l) => ({
      key: l.position,
      players: l.players.map((p) => ({
        name: p.name,
        team: p.team ?? "",
        grade: Number((p.rating ?? p.grade).toFixed(1)),
      })),
    })),
  });
}
