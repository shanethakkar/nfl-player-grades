import type { Metadata } from "next";

import { getAllTeams } from "@/lib/queries";

import { generateTeamMetadata, TeamProfile } from "../_lib/team-profile";

// Static (built once per weekly deploy, no revalidation). `/teams/[abbr]` is the team's latest season. All 32
// abbreviations are prerendered at build time; unknown abbrs 404
// after a single cheap lookup.
export const dynamicParams = false;

type PageProps = {
  params: Promise<{ abbr: string }>;
};

export async function generateStaticParams() {
  // No try/catch: if the database read fails the build must fail, not ship
  // a site with zero pages (dynamicParams is false).
  const teams = await getAllTeams();
  return teams.map((team) => ({ abbr: team.abbr }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { abbr } = await params;
  return generateTeamMetadata(abbr);
}

export default async function TeamPage({ params }: PageProps) {
  const { abbr } = await params;
  return <TeamProfile abbrRaw={abbr} />;
}
