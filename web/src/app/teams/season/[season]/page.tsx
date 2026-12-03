import type { Metadata } from "next";

import { getGradedTeamSeasons } from "@/lib/queries";

import { generateTeamsIndexMetadata, TeamsIndex } from "../../_lib/teams-index";

// Static (built once per weekly deploy, no revalidation). Historical team-leaderboard seasons are prerendered so crawlers
// and year-picker clicks hit the CDN instead of a function.
export const dynamicParams = false;

type PageProps = {
  params: Promise<{ season: string }>;
};

export async function generateStaticParams() {
  // No try/catch: if the database read fails the build must fail, not ship
  // a site with zero pages (dynamicParams is false).
  const seasons = await getGradedTeamSeasons();
  return seasons.map((season) => ({ season: String(season) }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { season } = await params;
  return generateTeamsIndexMetadata(season);
}

export default async function TeamsSeasonPage({ params }: PageProps) {
  const { season } = await params;
  return <TeamsIndex seasonRaw={season} />;
}
