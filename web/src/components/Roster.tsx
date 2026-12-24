"use client";

import Link from "next/link";
import { useState } from "react";

import type { RosterRow } from "@/lib/data/team";
import { findPosition } from "@/lib/positions";

import { Grade } from "./Grade";
import { Portrait } from "./Portrait";

/** Everyone who suited up, by season grade. Players with few snaps are tucked away. */
export function Roster({ rows }: { rows: RosterRow[] }) {
  const regulars = rows.filter((r) => r.ranked);
  const [all, setAll] = useState(regulars.length === 0);
  const shown = all ? rows : regulars;
  const rest = rows.length - regulars.length;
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
            <Grade value={r.grade} className="w-10 text-right text-[24px]" />
          </li>
        ))}
      </ul>
      {rest > 0 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="control mt-6">
          {all ? "Hide" : "Show"} {rest} more players
        </button>
      )}
    </div>
  );
}
