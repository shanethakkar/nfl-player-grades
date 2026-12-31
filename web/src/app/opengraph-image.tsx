import { getLeaders } from "@/lib/data/home";
import { getDefaultView, getSeasons } from "@/lib/data/seasons";
import { SHARE_SIZE, shareImage } from "@/lib/share-image";

export const alt = "NFL Player Grades: a grade for every NFL player";
export const size = SHARE_SIZE;
export const contentType = "image/png";
export const dynamic = "force-static";

/** The top player at six positions. */
export default async function Image() {
  const [[season], view] = await Promise.all([getSeasons(), getDefaultView()]);
  const by = view === "overall" ? "rating" : "grade";
  const leaders = await getLeaders(season, 3, by);
  const cast = leaders
    .filter((l) => !["OL", "K", "P"].includes(l.position))
    .flatMap((l) => {
      const p = l.players.find((x) => x.portrait);
      return p ? [{ ...p, position: l.position, grade: p[by] ?? p.grade }] : [];
    });
  return shareImage(["How good", "is every", "NFL player?"], 72, cast);
}
