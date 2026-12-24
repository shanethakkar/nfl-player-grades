"use client";

import { useState } from "react";

import { COMPONENTS, POSITIONS } from "@/lib/positions";
import { shares } from "@/lib/scale";

/** What counts at each position, and how much. */
export function PositionWeights() {
  const [key, setKey] = useState("QB");
  const info = POSITIONS.find((p) => p.key === key)!;
  const parts = shares(key);
  const most = parts[0].share;
  return (
    <div>
      <div role="group" aria-label="Position" className="scroll-x -mx-4 flex gap-1.5 px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {POSITIONS.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-label={p.many}
            aria-pressed={p.key === key}
            onClick={() => setKey(p.key)}
            className="control shrink-0 px-4"
          >
            {p.tab}
          </button>
        ))}
      </div>
      <div aria-live="polite" className="mt-6">
        <h3 className="text-[18px] font-semibold">{info.many}</h3>
        <ul className="mt-2">
          {parts.map(({ name, share }) => (
            <li key={name} className="grid gap-x-8 gap-y-2 border-b border-line py-4 sm:grid-cols-2 sm:items-center">
              <div>
                <p className="font-medium">{COMPONENTS[name].label}</p>
                <p className="text-[15px] leading-snug text-soft">{COMPONENTS[name].about}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="h-2 grow">
                  <span
                    className="block h-full origin-left rounded-full bg-ink transition-transform duration-500 ease-in-out motion-reduce:transition-none"
                    style={{ transform: `scaleX(${share / most})` }}
                  />
                </span>
                <span className="w-10 text-right tabular-nums">{Math.round(share * 100)}%</span>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[15px] text-soft">
          {key === "OL"
            ? "Graded as a unit, because no public data separates the five blockers."
            : `Ranked with at least ${info.minimum} over a full season, and fewer while a season is in progress.`}
        </p>
      </div>
    </div>
  );
}
