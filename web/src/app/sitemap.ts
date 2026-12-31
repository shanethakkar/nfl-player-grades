import type { MetadataRoute } from "next";

import { getPlayerSlugs } from "@/lib/data/player";
import { getBoards, getDefaultView, getSeasons } from "@/lib/data/seasons";
import { getTeams, getTeamSeasons } from "@/lib/data/team";
import { boardHref, teamHref, teamsHref, type View } from "@/lib/paths";

const SITE = "https://nfl-grades.shanethakkar.com";

/** Every page under its canonical address: the default view is the bare one. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [seasons, boards, teamSeasons, teams, slugs, standard] = await Promise.all([
    getSeasons(),
    getBoards(),
    getTeamSeasons(),
    getTeams(),
    getPlayerSlugs(),
    getDefaultView(),
  ]);
  const latest = seasons[0];
  const short = (view: View) => (view === standard ? undefined : view);
  const now = boards.filter((b) => b.season === latest).map((b) => b.position);
  const paths = [
    "/",
    "/methodology",
    "/pro-bowl",
    ...(["overall", ...seasons] as View[]).map((v) => boardHref(null, short(v))),
    // Lines have no Overall. Their latest season is always the bare address.
    ...now.filter((p) => p !== "OL").map((p) => boardHref(p, short("overall"))),
    ...boards.map((b) =>
      boardHref(b.position, b.position === "OL" && b.season === latest ? undefined : short(b.season)),
    ),
    ...(["overall", ...teamSeasons] as View[]).map((v) => teamsHref(short(v))),
    ...teams.flatMap((t) => teamSeasons.map((s) => teamHref(t.abbr, s, teamSeasons[0]))),
    ...slugs.map((s) => `/players/${s}`),
  ];
  return paths.map((path) => ({ url: SITE + path }));
}
