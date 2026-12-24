import { NextResponse } from "next/server";
import {
  getGradedPositions,
  getGradedSeasons,
  getLeaderboard,
  getSeasonThroughWeek,
} from "@/lib/queries";

// Rendered once at build time, like the rest of the site, so it always
// matches the leaderboards from the same weekly build.
export const dynamic = "force-static";

const ORDER = [
  "QB", "RB", "WR", "TE", "OL", "EDGE", "iDL", "LB", "CB", "S", "K", "P",
];
const PER_POSITION = 4;

/**
 * Top qualified players at each position for the latest graded season. Read
 * by the homepage of shanethakkar.com (`lib/nflGrades.ts` there), so keep the
 * response shape stable.
 */
export async function GET() {
  const [seasons, graded] = await Promise.all([
    getGradedSeasons(),
    getGradedPositions(),
  ]);
  const season = seasons[0];
  if (season === undefined) {
    return NextResponse.json({ error: "No graded seasons" }, { status: 404 });
  }

  const [throughWeek, positions] = await Promise.all([
    getSeasonThroughWeek(season),
    Promise.all(
      ORDER.filter((key) => graded.includes(key)).map(async (key) => ({
        key,
        players: (await getLeaderboard(season, key))
          .filter((e) => e.qualified)
          .sort((a, b) => b.composite_grade - a.composite_grade)
          .slice(0, PER_POSITION)
          .map((e) => ({
            name: e.full_name,
            team: e.team_abbr ?? "",
            grade: Number(Number(e.composite_grade).toFixed(1)),
          })),
      })),
    ),
  ]);

  return NextResponse.json({ season, throughWeek, positions });
}
