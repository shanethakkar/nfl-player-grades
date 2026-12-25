"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { TeamRow } from "@/lib/data/team";
import type { Breakdown } from "@/lib/data/team-why";
import { lastName } from "@/lib/names";
import { teamHref } from "@/lib/paths";
import { record } from "@/lib/record";

import { pointsHex, signed } from "./Breakdown";
import { Grade } from "./Grade";
import { TeamLogo } from "./TeamLogo";

type Key = "rating" | "grade" | "offense" | "defense" | "specialTeams" | "wins" | "pointDiff";
type Column = { key: Key; label: string };

const PHASES: Column[] = [
  { key: "offense", label: "Offense" },
  { key: "defense", label: "Defense" },
  { key: "specialTeams", label: "Special teams" },
];
const RECORD: Column = { key: "wins", label: "Record" };

/** "DeVito in for Maye, −3.8" */
function changeNote({ starter, replaced, points }: NonNullable<Breakdown["change"]>): string {
  return `${lastName(starter)} in for ${lastName(replaced[0])}, ${signed(points)}`;
}

/**
 * All 32 teams. With `why` it ranks by Overall and splits it into points.
 * Without, it ranks by the season's grade and shows the grades behind it.
 */
export function TeamTable({
  rows,
  season,
  latest,
  why,
}: {
  rows: TeamRow[];
  season: number;
  latest: number;
  why?: Record<number, Breakdown>;
}) {
  const lead: Column = why ? { key: "rating", label: "Overall" } : { key: "grade", label: `${season} grade` };
  const rest: Column[] = why ? [...PHASES, RECORD] : [...PHASES, RECORD, { key: "pointDiff", label: "Point diff." }];
  const [conference, setConference] = useState<"All" | "AFC" | "NFC">("All");
  const [sort, setSort] = useState<{ key: Key; asc: boolean }>({ key: lead.key, asc: false });

  const value = (t: TeamRow, key: Key): number => {
    if (key === "wins") return (t.wins + t.ties / 2) / Math.max(1, t.games);
    if (why && (key === "offense" || key === "defense" || key === "specialTeams")) return why[t.id][key];
    return t[key] ?? 0;
  };
  const shown = rows
    .filter((r) => conference === "All" || r.conference === conference)
    .sort(
      (a, b) =>
        (value(a, sort.key) - value(b, sort.key)) * (sort.asc ? 1 : -1) || value(b, lead.key) - value(a, lead.key),
    );

  const cell = (t: TeamRow, key: Key) => {
    if (key === "wins") return record(t);
    if (key === "pointDiff") return `${t.pointDiff > 0 ? "+" : t.pointDiff < 0 ? "−" : ""}${Math.abs(t.pointDiff)}`;
    if (why && key !== "rating") {
      const points = value(t, key);
      return (
        <span className="text-[18px] font-semibold" style={{ color: pointsHex(points) }}>
          {signed(points)}
        </span>
      );
    }
    return <Grade value={t[key]} className={key === lead.key ? "text-[26px]" : "text-[20px]"} />;
  };

  const header = (c: Column) => {
    const on = sort.key === c.key;
    const Arrow = sort.asc ? ArrowUp : ArrowDown;
    return (
      <th
        key={c.key}
        scope="col"
        aria-sort={on ? (sort.asc ? "ascending" : "descending") : undefined}
        className={`font-medium ${why ? "w-[14%]" : "w-[12%]"}`}
      >
        <button
          type="button"
          onClick={() => setSort((s) => ({ key: c.key, asc: s.key === c.key && !s.asc }))}
          className={`inline-flex h-11 items-center gap-1 whitespace-nowrap transition-colors hover:text-ink ${on ? "text-ink" : ""}`}
        >
          {c.label}
          <Arrow size={14} aria-hidden className={on ? "" : "invisible"} />
        </button>
      </th>
    );
  };

  return (
    <div>
      <div role="group" aria-label="Conference" className="flex gap-1.5">
        {(["All", "AFC", "NFC"] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={conference === c}
            onClick={() => setConference(c)}
            className="control"
          >
            {c}
          </button>
        ))}
      </div>
      <table className="mt-4 w-full border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-page text-[14px] text-soft max-md:hidden">
          {why && (
            <tr>
              <td colSpan={3} />
              <th scope="colgroup" colSpan={3} className="pt-2 font-medium">
                Points above or below average
              </th>
              <td />
            </tr>
          )}
          <tr className="border-b border-line">
            <th scope="col" className="w-12">
              <span className="sr-only">Rank</span>
            </th>
            <th scope="col" className="font-medium">
              Team
            </th>
            {[lead, ...rest].map(header)}
          </tr>
        </thead>
        <tbody>
          {shown.map((t, i) => {
            const change = why?.[t.id].change;
            return (
              <tr key={t.id} className="row-link relative border-b border-line">
                <td className="w-9 py-3 pl-1 text-[15px] tabular-nums text-dim sm:w-12">{i + 1}</td>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-3">
                    <TeamLogo abbr={t.abbr} size={40} />
                    <div>
                      <Link
                        href={teamHref(t.abbr, season, latest)}
                        className="text-[17px] font-medium after:absolute after:inset-0"
                      >
                        {t.name}
                      </Link>
                      <span className="block text-[14px] leading-snug text-soft md:hidden">
                        {record(t)}
                        {why
                          ? `, offense ${signed(why[t.id].offense)}, defense ${signed(why[t.id].defense)}`
                          : `, offense ${Math.round(t.offense)}, defense ${Math.round(t.defense)}`}
                      </span>
                      {change && (
                        <span className="block text-[14px] leading-snug text-soft">{changeNote(change)}</span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="tabular-nums max-md:text-right">{cell(t, lead.key)}</td>
                {rest.map((c) => (
                  <td key={c.key} className="tabular-nums max-md:hidden">
                    {cell(t, c.key)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
