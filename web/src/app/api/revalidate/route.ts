import { timingSafeEqual } from "node:crypto";

import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { DATA_TAG } from "@/lib/cache-config";

/**
 * POST /api/revalidate
 *
 * Called by the weekly grades workflow (.github/workflows/weekly.yml)
 * right after `nflgrades weekly` succeeds. Pages and queries are cached
 * for 7 days, so this is what makes new grades show up on Wednesday.
 *
 * Auth: `Authorization: Bearer <REVALIDATE_SECRET>`. Does no database
 * work itself; it only marks the caches stale, and each page rebuilds
 * the next time somebody (or a crawler) requests it.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "REVALIDATE_SECRET is not configured." },
      { status: 503 },
    );
  }

  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  revalidateTag(DATA_TAG);
  revalidatePath("/", "layout");

  return NextResponse.json(
    { revalidated: true, tag: DATA_TAG, at: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
