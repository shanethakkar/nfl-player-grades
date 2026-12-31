"use client";

import { ChevronDown } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import type { PositionStrips } from "@/lib/data/how";
import { AVERAGE, gradeHex, ordinal, SCALE_MAX } from "@/lib/grade";
import { COMPONENTS, position } from "@/lib/positions";

import { Grade } from "./Grade";
import { Portrait } from "./Portrait";

const ROW = "grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-2 lg:grid-cols-[290px_minmax(0,1fr)_72px] lg:gap-x-10";

/** Almost everyone is above 45, so the strips start there. */
const FLOOR = 45;
const x = (grade: number) => ((Math.max(FLOOR, grade) - FLOOR) / (SCALE_MAX - FLOOR)) * 100;

/** A mark for everyone at the position, and a dot for the leader. The more a stat counts, the taller its marks. */
function Strip({ field, mine, height }: { field: number[]; mine: number | null; height: number }) {
  return (
    <span aria-hidden className="relative col-span-2 block h-11 max-lg:order-last lg:col-span-1">
      <span className="absolute inset-y-0 border-l border-dashed border-white/25" style={{ left: `${x(AVERAGE)}%` }} />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 44" preserveAspectRatio="none">
        <path
          d={field.map((g) => `M${x(g).toFixed(1)} ${22 - height / 2}v${height}`).join("")}
          stroke="rgb(255 255 255 / 0.34)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {mine != null && (
        <span
          className="absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-[3px] ring-page"
          style={{ left: `${x(mine)}%`, backgroundColor: gradeHex(mine) }}
        />
      )}
    </span>
  );
}

/** What counts at each position, shown on this season's best player there. */
export function StatStrips({ positions }: { positions: PositionStrips[] }) {
  const [key, setKey] = useState("WR");
  const { leader, grade, field, stats } = positions.find((p) => p.key === key)!;
  const info = position(key);
  const most = stats[0].share;
  return (
    <div>
      <div role="group" aria-label="Position" className="scroll-x -mx-4 flex gap-1.5 px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {positions.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-label={position(p.key).many}
            aria-pressed={p.key === key}
            onClick={() => setKey(p.key)}
            className="control shrink-0 px-4"
          >
            {position(p.key).tab}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="mt-7">
        <div className="flex items-center gap-4">
          <Portrait portrait={leader.portrait} team={leader.team} logoSize={36} className="h-16 w-16 rounded-2xl" />
          <div className="min-w-0">
            <h3 className="truncate text-[20px] font-semibold">
              <Link href={leader.href as Route} className="underline decoration-white/30 underline-offset-4 hover:decoration-white">
                {leader.name}
              </Link>
            </h3>
            <p className="text-soft">
              {ordinal(1)} of {field.length} {info.many.toLowerCase()}
              {key !== "OL" && `, minimum ${info.minimum} a season`}
            </p>
          </div>
        </div>

        <div aria-hidden className="mt-5 lg:ml-[330px] lg:mr-[112px]">
          <span className="block w-fit -translate-x-1/2 text-[14px] text-soft" style={{ marginLeft: `${x(AVERAGE)}%` }}>
            Average
          </span>
        </div>
        <ul className="mt-2 border-t border-line">
          {stats.map((s) => {
            const c = COMPONENTS[s.name];
            return (
              <li key={`${key} ${s.name}`} className={`${ROW} border-b border-line py-3.5 lg:items-center`}>
                <details className="group min-w-0">
                  <summary className="cursor-pointer list-none text-[17px] font-medium [&::-webkit-details-marker]:hidden">
                    <span>
                      <span className="flex items-center gap-1.5">
                        {c.label}
                        <ChevronDown size={16} aria-hidden className="shrink-0 text-dim transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                      </span>
                      <span className="block text-[15px] font-normal tabular-nums text-soft">
                        {Math.round(s.share * 100)}% of the grade
                      </span>
                    </span>
                  </summary>
                  <p className="mb-1.5 text-[15px] leading-snug text-soft">{c.about}</p>
                </details>
                <Strip field={s.field} mine={s.grade} height={8 + 34 * (s.share / most)} />
                <span className="text-right text-[17px] font-medium tabular-nums">
                  {s.value == null ? "–" : c.format(s.value)}
                </span>
              </li>
            );
          })}
          <li className={`${ROW} items-center py-4`}>
            <span className="text-[17px] font-semibold">Grade</span>
            <Strip field={field} mine={grade} height={42} />
            <span className="text-right">
              <Grade value={grade} className="text-[36px]" />
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
