"use client";

import Link from "next/link";
import { useState } from "react";

import type { RosterRow } from "@/lib/data/team";
import { findPosition } from "@/lib/positions";

import { Grade } from "./Grade";
import { Portrait } from "./Portrait";

/** Everyone who suited up, rated players first. */
export function Roster({ rows, season }: { rows: RosterRow[]; season: number }) {
  const [all, setAll] = useState(false);
  const rated = rows.filter((r) => r.rating != null);
  const shown = all ? rows : rated;
  const rest = rows.length - rated.length;
  return (
    <div>
      <ul className="grid gap-x-12 md:grid-cols-2">
        {shown.map((r) => (
          <li
            key={r.id}
            className="row-link relative -mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5"
          >
            <Portrait portrait={r.portrait} team={r.team} className="h-11 w-11 rounded-xl" logoSize={26} />
            <div className="min-w-0 grow">
              {r.href ? (
                <Link href={r.href as never} prefetch={false} className="block truncate font-medium after:absolute after:inset-0">
                  {r.name}
                </Link>
              ) : (
                <span className="block truncate font-medium">{r.name}</span>
              )}
              <span className="block text-[14px] leading-tight text-soft">
                {findPosition(r.position)?.tab ?? r.position}, {r.snaps.toLocaleString("en-US")} snaps
              </span>
            </div>
            {r.grade != null && (
              <span className="text-[14px] tabular-nums text-soft">
                {season}: {Math.round(r.grade)}
              </span>
            )}
            <Grade value={r.rating} className="w-10 text-right text-[24px]" />
          </li>
        ))}
      </ul>
      {rest > 0 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="control mt-6">
          {all ? "Hide" : "Show"} {rest} players without a rating
        </button>
      )}
    </div>
  );
}
