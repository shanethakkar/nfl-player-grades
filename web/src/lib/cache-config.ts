/**
 * Shared cache settings for DB-backed data.
 *
 * Grades only change when the weekly pipeline runs (Wednesdays, see
 * .github/workflows/weekly.yml). Every cached query is tagged with
 * DATA_TAG so `POST /api/revalidate` can purge them right after a
 * refresh; the 7-day TTL is only a safety net if that call fails.
 *
 * Every page's `export const revalidate` must be the literal 604800
 * (Next.js needs a statically analysable value); keep it equal to
 * DATA_REVALIDATE_SECONDS.
 */
export const DATA_TAG = "grades-data";
export const DATA_REVALIDATE_SECONDS = 604800; // 7 days

export const DATA_CACHE_OPTIONS: { revalidate: number; tags: string[] } = {
  revalidate: DATA_REVALIDATE_SECONDS,
  tags: [DATA_TAG],
};
