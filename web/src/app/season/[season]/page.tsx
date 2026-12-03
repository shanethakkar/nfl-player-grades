import type { Metadata } from "next";

import { getGradedSeasons } from "@/lib/queries";

import { generateHomeMetadata, HomeLeaderboard } from "../../_lib/home";

// Static (built once per weekly deploy, no revalidation). Historical leaderboard seasons (default position, QB) are
// prerendered so year-picker clicks hit the CDN.
export const dynamicParams = false;

type PageProps = {
  params: Promise<{ season: string }>;
};

export async function generateStaticParams() {
  // No try/catch: if the database read fails the build must fail, not ship
  // a site with zero pages (dynamicParams is false).
  const seasons = await getGradedSeasons();
  return seasons.map((season) => ({ season: String(season) }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { season } = await params;
  return generateHomeMetadata(season);
}

export default async function SeasonPage({ params }: PageProps) {
  const { season } = await params;
  return <HomeLeaderboard seasonRaw={season} />;
}
