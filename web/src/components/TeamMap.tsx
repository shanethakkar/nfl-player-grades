import Link from "next/link";
import type { CSSProperties } from "react";

import type { TeamRow } from "@/lib/data/team";
import { teamHref } from "@/lib/paths";

import { TeamLogo } from "./TeamLogo";

export type MapTeam = { team: TeamRow; offense: number; defense: number; faded: boolean };

type Spot = { x: number; y: number };

/**
 * Moves crowded logos just far enough apart to tell them apart. Spots are percentages of a
 * `width` by `height` plot, and no team crosses to the other side of average.
 */
function spread(spots: Spot[], middle: Spot, width: number, height: number, gap: number): Spot[] {
  const out = spots.map((s) => ({ ...s }));
  const hold = (v: number, was: number, mid: number) =>
    Math.min(100, Math.max(0, was >= mid ? Math.max(v, mid) : Math.min(v, mid)));
  for (let round = 0; round < 200; round++) {
    let moved = false;
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const dx = ((out[j].x - out[i].x) * width) / 100 || 0.01;
        const dy = ((out[j].y - out[i].y) * height) / 100;
        const apart = Math.hypot(dx, dy);
        if (apart >= gap - 0.1) continue;
        moved = true;
        const push = (gap - apart) / 2 / apart;
        for (const [k, sign] of [[i, -1], [j, 1]]) {
          out[k].x = hold(out[k].x + ((dx * push * sign) / width) * 100, spots[k].x, middle.x);
          out[k].y = hold(out[k].y + ((dy * push * sign) / height) * 100, spots[k].y, middle.y);
        }
      }
    if (!moved) break;
  }
  return out;
}

/** Every team placed by its offense, left to right, and its defense, bottom to top. */
export function TeamMap({
  teams,
  average,
  format,
  season,
  latest,
}: {
  teams: MapTeam[];
  /** An average offense or defense, in the same numbers. */
  average: number;
  format: (v: number) => string;
  season: number;
  latest: number;
}) {
  const scale = (key: "offense" | "defense") => {
    const values = [...teams.map((t) => t[key]), average];
    const [low, high] = [Math.min(...values), Math.max(...values)];
    return (v: number) => ((v - low) / (high - low)) * 100;
  };
  const [x, y] = [scale("offense"), scale("defense")];
  const spots = teams.map((t) => ({ x: x(t.offense), y: y(t.defense) }));
  const middle = { x: x(average), y: y(average) };
  const [phone, wide] = [spread(spots, middle, 278, 424, 27), spread(spots, middle, 900, 564, 42)];
  const corner = "flex justify-between text-[15px] font-medium text-soft sm:text-[17px]";
  return (
    <div className="mt-6 rounded-3xl bg-surface p-4 sm:p-6">
      <div className={corner}>
        <span>Carried by defense</span>
        <span>Good at both</span>
      </div>
      <div className="relative my-3 h-[480px] sm:h-[620px]">
        <span aria-hidden className="absolute inset-x-0 border-t border-dashed border-white/20" style={{ top: `calc(28px + (100% - 56px) * ${1 - y(average) / 100})` }} />
        <span aria-hidden className="absolute inset-y-0 border-l border-dashed border-white/20" style={{ left: `calc(24px + (100% - 48px) * ${x(average) / 100})` }} />
        <ul className="absolute inset-x-6 inset-y-7">
          {teams.map(({ team, offense, defense, faded }, i) => (
            <li
              key={team.id}
              className={`group absolute left-[var(--x)] top-[var(--y)] sm:left-[var(--wide-x)] sm:top-[var(--wide-y)] -translate-x-1/2 -translate-y-1/2 transition-opacity focus-within:z-20 hover:z-20 ${faded ? "opacity-15" : ""}`}
              style={
                {
                  "--x": `${phone[i].x}%`,
                  "--y": `${100 - phone[i].y}%`,
                  "--wide-x": `${wide[i].x}%`,
                  "--wide-y": `${100 - wide[i].y}%`,
                } as CSSProperties
              }
            >
              <Link
                href={teamHref(team.abbr, season, latest)}
                aria-label={`${team.name}, offense ${format(offense)}, defense ${format(defense)}`}
                className="block transition-transform duration-150 ease-out hover:scale-125 motion-reduce:transition-none"
              >
                <span className="sm:hidden">
                  <TeamLogo abbr={team.abbr} size={32} />
                </span>
                <span className="max-sm:hidden">
                  <TeamLogo abbr={team.abbr} size={48} />
                </span>
              </Link>
              <span
                aria-hidden
                className={`pointer-events-none absolute hidden whitespace-nowrap rounded-xl bg-raised px-3 py-2 text-[14px] leading-snug shadow-[0_8px_24px_rgb(0_0_0/0.5)] group-focus-within:block group-hover:block ${y(defense) < 20 ? "bottom-full mb-2" : "top-full mt-2"} ${x(offense) > 75 ? "right-0" : x(offense) < 25 ? "left-0" : "left-1/2 -translate-x-1/2"}`}
              >
                <span className="block font-semibold">{team.name}</span>
                <span className="text-soft">
                  Offense {format(offense)}, defense {format(defense)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className={corner}>
        <span>Struggling at both</span>
        <span>Carried by offense</span>
      </div>
    </div>
  );
}
