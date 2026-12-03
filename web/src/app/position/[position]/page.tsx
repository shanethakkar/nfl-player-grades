import type { Metadata } from "next";

import {
  generateHomeMetadata,
  HomeLeaderboard,
  POSITION_ORDER,
} from "../../_lib/home";
import { getGradedPositions } from "@/lib/queries";

// Static (built once per weekly deploy, no revalidation). Latest-season leaderboards for each graded position, including
// QB at `/position/QB` so `/?position=QB` can land here instead of
// bouncing to `/`.
export const dynamic = "force-static";
export const dynamicParams = false;

type PageProps = {
  params: Promise<{ position: string }>;
};

export async function generateStaticParams() {
  // No try/catch: if the database read fails the build must fail, not ship
  // a site with zero pages (dynamicParams is false).
  const graded = await getGradedPositions();
  return POSITION_ORDER.filter((p) => graded.includes(p)).map(
    (position) => ({ position }),
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { position } = await params;
  return generateHomeMetadata(undefined, position);
}

export default async function PositionPage({ params }: PageProps) {
  const { position } = await params;
  return <HomeLeaderboard positionRaw={position} />;
}
