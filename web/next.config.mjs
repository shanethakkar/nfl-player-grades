/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  typedRoutes: true,
  // Old `?season=` links (in-app shares, crawler indexes) move to
  // path-based URLs so the team pages can stay static/ISR.
  async redirects() {
    return [
      { source: "/methodology/audit", destination: "/methodology", permanent: true },
      { source: "/about/decisions", destination: "/methodology", permanent: true },
      {
        source: "/teams",
        has: [{ type: "query", key: "season", value: "(?<season>\\d{4})" }],
        destination: "/teams/season/:season?",
        permanent: true,
      },
      {
        source: "/teams/:abbr",
        has: [{ type: "query", key: "season", value: "(?<season>\\d{4})" }],
        destination: "/teams/:abbr/:season?",
        permanent: true,
      },
      // Homepage: both params first so `?season=&position=` doesn't
      // get swallowed by the single-param rules. A trailing `?` on
      // the destination strips the original query string so
      // `/?season=2025` becomes `/season/2025`, not
      // `/season/2025?season=2025`.
      {
        source: "/",
        has: [
          { type: "query", key: "season", value: "(?<season>\\d{4})" },
          { type: "query", key: "position", value: "(?<position>[^&]+)" },
        ],
        destination: "/season/:season/position/:position?",
        permanent: true,
      },
      {
        source: "/",
        has: [{ type: "query", key: "season", value: "(?<season>\\d{4})" }],
        destination: "/season/:season?",
        permanent: true,
      },
      {
        source: "/",
        has: [{ type: "query", key: "position", value: "(?<position>[^&]+)" }],
        destination: "/position/:position?",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
