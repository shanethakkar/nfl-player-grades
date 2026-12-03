import { NextResponse } from "next/server";

import { getPlayerSearchIndex } from "@/lib/queries";

/**
 * GET /api/players/search-index
 *
 * Every graded player, pre-ranked (best grade first). Rendered once at
 * build time and served as a static file; the header autocomplete
 * (`PlayerSearch`) downloads it on first use and filters in the browser,
 * so searching never touches the database.
 */
export const dynamic = "force-static";

export async function GET() {
  const results = await getPlayerSearchIndex();
  return NextResponse.json({ results });
}
