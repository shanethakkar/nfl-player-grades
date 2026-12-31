import { getProBowl, topSnubs } from "@/lib/data/pro-bowl";
import { SHARE_SIZE, shareImage } from "@/lib/share-image";

export const alt = "Six Pro Bowl snubs and their grades";
export const size = SHARE_SIZE;
export const contentType = "image/png";
export const dynamic = "force-static";

export default async function Image() {
  return shareImage(["The Pro Bowl", "snubs"], 66, topSnubs(await getProBowl()));
}
