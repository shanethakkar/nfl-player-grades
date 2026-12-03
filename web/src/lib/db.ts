/**
 * Postgres client for build-time reads.
 *
 * The site is fully static (see `build-memo.ts`): pages are rendered during
 * `next build`, and the deployed server must never open a database
 * connection, because a single crawler hit would wake Neon and keep it
 * awake. In a production runtime (anything that is not the build itself) the
 * client therefore throws on first use instead of connecting.
 *
 * Uses the `postgres` package. `prepare: false` is required for Neon's
 * pooled endpoint (PgBouncer). `max: 1` keeps each build worker to a single
 * connection so a many-worker build cannot exhaust the pooler.
 */

import postgres from "postgres";

declare global {
  var __sql: ReturnType<typeof postgres> | undefined;
}

const isBuild = process.env.NEXT_PHASE === "phase-production-build";
const isProdRuntime = process.env.NODE_ENV === "production" && !isBuild;

function createClient(): ReturnType<typeof postgres> {
  if (isProdRuntime) {
    // Fail loudly rather than quietly waking the database. A real client
    // is returned (query fragments built at module load still work), but
    // opening a connection throws, so no query can ever reach Neon.
    // `socket` is supported by postgres.js but missing from its typings.
    return postgres({
      max: 1,
      socket: () => {
        throw new Error(
          "Database access is disabled at runtime: this site is static and " +
            "reads the database only during `next build`.",
        );
      },
    } as postgres.Options<Record<string, postgres.PostgresType>>);
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy web/.env.local.example to web/.env.local.",
    );
  }
  return postgres(connectionString, {
    prepare: false,
    max: 1,
    idle_timeout: 20,
  });
}

export const sql = globalThis.__sql ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__sql = sql;
}
