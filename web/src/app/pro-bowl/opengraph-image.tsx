import { getProBowl, topSnubs } from "@/lib/data/pro-bowl";
import { SHARE_SIZE, shareImage } from "@/lib/share-image";

export const alt = "The top-graded players who missed the Pro Bowl";
export const size = SHARE_SIZE;
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  return shareImage(["Top grade,", "no Pro Bowl"], 70, topSnubs(await getProBowl()));
}
