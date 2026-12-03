/**
 * Build-time memoization for database reads.
 *
 * The site is fully static: every page is rendered once, during `next
 * build`, and the production server never talks to the database. These
 * reads therefore only run while the build is generating pages, and a
 * memo is all that is needed to avoid repeating the same query for every
 * page that shares it (the leaderboard, season list, team list, and so on).
 *
 * This deliberately is NOT `unstable_cache`: Vercel's data cache persists
 * across deployments, so a cached query could hand next week's build last
 * week's grades. A plain in-process memo dies with the build worker.
 *
 * Results are round-tripped through JSON to match what `unstable_cache`
 * used to return (plain data, no Date objects or `undefined` fields) and
 * so one page cannot mutate the rows another page sees.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function memoizeForBuild<A extends any[], R>(
  fn: (...args: A) => Promise<R>,
): (...args: A) => Promise<R> {
  const memo = new Map<string, Promise<string>>();
  return async (...args: A): Promise<R> => {
    const key = JSON.stringify(args);
    let hit = memo.get(key);
    if (hit === undefined) {
      hit = fn(...args).then((value) => JSON.stringify(value ?? null));
      // Don't keep a failed read; a retry may succeed.
      hit.catch(() => memo.delete(key));
      memo.set(key, hit);
    }
    return JSON.parse(await hit) as R;
  };
}
