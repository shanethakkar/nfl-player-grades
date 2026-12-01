/**
 * CDN cache headers for public, read-only API responses.
 *
 * Grades change once a week, so Vercel's CDN may serve a response for a
 * day and keep serving a stale copy (while it refetches in the background)
 * for up to a week. This keeps crawlers and repeat hits off the function
 * and off the database.
 */
export const CDN_CACHE_CONTROL =
  "public, s-maxage=86400, stale-while-revalidate=604800";

export const CDN_CACHE_HEADERS = { "Cache-Control": CDN_CACHE_CONTROL };
