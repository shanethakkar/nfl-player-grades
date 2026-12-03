import type { Metadata } from "next";

import { generateHomeMetadata, HomeLeaderboard } from "./_lib/home";

// Static (built once per weekly deploy, no revalidation). `/` is the latest season + QB and has no searchParams, so the
// page can be prerendered and served from the CDN.

export async function generateMetadata(): Promise<Metadata> {
  return generateHomeMetadata();
}

export default async function HomePage() {
  return <HomeLeaderboard />;
}
