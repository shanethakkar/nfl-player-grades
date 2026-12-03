import type { Metadata } from "next";

import { getGradedPositions, getGradedSeasons } from "@/lib/queries";

import {
  generateHomeMetadata,
  HomeLeaderboard,
  POSITION_ORDER,
} from "../../../../_lib/home";

// Static (built once per weekly deploy, no revalidation). Every graded season × position is prerendered, including QB
// at `/season/[season]/position/QB`.
export const dynamic = "force-static";
export const dynamicParams = false;

type PageProps = {
  params: Promise<{ season: string; position: string }>;
};

export async function generateStaticParams() {
  // No try/catch: if the database read fails the build must fail, not ship
  // a site with zero pages (dynamicParams is false).
  const [seasons, graded] = await Promise.all([
    getGradedSeasons(),
    getGradedPositions(),
  ]);
  const positions = POSITION_ORDER.filter((p) => graded.includes(p));
  return seasons.flatMap((season) =>
    positions.map((position) => ({ season: String(season), position })),
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { season, position } = await params;
  return generateHomeMetadata(season, position);
}

export default async function SeasonPositionPage({ params }: PageProps) {
  const { season, position } = await params;
  return <HomeLeaderboard seasonRaw={season} positionRaw={position} />;
}
