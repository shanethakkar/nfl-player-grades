import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";
import sharp from "sharp";

import { getLeaders } from "@/lib/data/home";
import { getDefaultView, getSeasons } from "@/lib/data/seasons";
import { fmtGrade, gradeHex } from "@/lib/grade";
import { position } from "@/lib/positions";
import { tileColor } from "@/lib/teams";

export const alt = "NFL Player Grades: a grade for every NFL player";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-static";

/** The picture shown when a page is shared: the top player at six positions. */
export default async function Image() {
  const [[season], view] = await Promise.all([getSeasons(), getDefaultView()]);
  const by = view === "overall" ? "rating" : "grade";
  const [leaders, font, display, logo] = await Promise.all([
    getLeaders(season, 3, by),
    readFile(join(process.cwd(), "src/fonts/Archivo-SemiBold.woff")),
    readFile(join(process.cwd(), "src/fonts/Archivo-Display.woff")),
    sharp(join(process.cwd(), "public/logo.svg"), { density: 72 * 12 }).resize(180, 132, { kernel: "nearest" }).png().toBuffer(),
  ]);
  const cast = leaders
    .filter((l) => !["OL", "K", "P"].includes(l.position))
    .flatMap((l) => {
      const p = l.players.find((x) => x.portrait);
      return p ? [{ ...p, position: l.position }] : [];
    })
    .slice(0, 6);
  // The image renderer can't read WebP.
  const pictures = await Promise.all(
    cast.map(async (p) => {
      const png = await sharp(join(process.cwd(), "public", p.portrait!)).png().toBuffer();
      return `data:image/png;base64,${png.toString("base64")}`;
    }),
  );
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 56px",
        background: "#0a0a0a",
        color: "#f4f4f2",
        fontFamily: "Archivo",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", width: 440 }}>
        <div style={{ display: "flex", alignItems: "center", fontFamily: "Display", fontSize: 33, letterSpacing: -0.8, marginBottom: 44 }}>
          <img src={`data:image/png;base64,${logo.toString("base64")}`} width={90} height={66} alt="" style={{ marginRight: 20 }} />
          NFL Player Grades
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontFamily: "Display", fontSize: 72, whiteSpace: "nowrap", lineHeight: 1.02, letterSpacing: -2.2 }}>
          <span>How good</span>
          <span>is every</span>
          <span>NFL player?</span>
        </div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", width: 606, gap: 12 }}>
        {cast.map((p, i) => (
          <div
            key={p.id}
            style={{ display: "flex", flexDirection: "column", width: 194, borderRadius: 20, overflow: "hidden", background: "#141414" }}
          >
            <div
              style={{ display: "flex", justifyContent: "center", alignItems: "flex-end", height: 168, background: tileColor(p.team) }}
            >
              <img src={pictures[i]} width={160} height={160} alt="" />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px" }}>
              <span style={{ fontSize: 26, color: "#b3b3af" }}>{position(p.position).tab}</span>
              <span style={{ fontSize: 48, color: gradeHex(p[by]!) }}>{fmtGrade(p[by])}</span>
            </div>
          </div>
        ))}
      </div>
    </div>,
    { ...size, fonts: [
        { name: "Archivo", data: font, weight: 600 },
        { name: "Display", data: display, weight: 600 },
      ] },
  );
}
