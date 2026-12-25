"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import type { TeamRow } from "@/lib/data/team";
import { teamHref } from "@/lib/paths";
import { record } from "@/lib/record";

import { Grade, RangeBar } from "./Grade";
import { TeamLogo } from "./TeamLogo";

type Key = "rating" | "grade" | "offense" | "defense" | "specialTeams" | "wins" | "pointDiff";
type Column = { key: Key; label: string };

const RESULTS: Column[] = [
  { key: "wins", label: "Record" },
  { key: "pointDiff", label: "Point diff." },
];

const PHASES: Column[] = [
  { key: "offense", label: "Offense" },
  { key: "defense", label: "Defense" },
  { key: "specialTeams", label: "Special teams" },
];

export function TeamTable({
  rows,
  season,
  latest,
  by,
}: {
  rows: TeamRow[];
  season: number;
  latest: number;
  by: "rating" | "grade";
}) {
  const overall = by === "rating";
  const grade: Column = { key: "grade", label: `${season} grade` };
  const [lead, ...rest]: Column[] = overall
    ? [{ key: "rating", label: "Overall" }, grade, ...RESULTS]
    : [grade, ...PHASES, ...RESULTS];
  const [conference, setConference] = useState<"All" | "AFC" | "NFC">("All");
  const [sort, setSort] = useState<{ key: Key; asc: boolean }>({ key: by, asc: false });
  const shown = rows
    .filter((r) => conference === "All" || r.conference === conference)
    .sort((a, b) => ((a[sort.key] ?? 0) - (b[sort.key] ?? 0)) * (sort.asc ? 1 : -1));

  const cell = (t: TeamRow, key: Key) => {
    if (key === "wins") return record(t);
    if (key === "pointDiff") return `${t.pointDiff > 0 ? "+" : t.pointDiff < 0 ? "−" : ""}${Math.abs(t.pointDiff)}`;
    return <Grade value={t[key]} className={key === by ? "text-[26px]" : "text-[20px]"} />;
  };

  const header = (c: Column, width: string) => {
    const on = sort.key === c.key;
    const Arrow = sort.asc ? ArrowUp : ArrowDown;
    return (
      <th
        key={c.key}
        scope="col"
        aria-sort={on ? (sort.asc ? "ascending" : "descending") : undefined}
        className={`font-medium ${width}`}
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
          <tr className="border-b border-line">
            <th scope="col" className="w-12">
              <span className="sr-only">Rank</span>
            </th>
            <th scope="col" className="font-medium">
              Team
            </th>
            {header(lead, overall ? "w-[14%]" : "w-[12%]")}
            {overall && (
              <th scope="col" className="w-[26%] pr-12 font-medium max-lg:hidden">
                Likely range
              </th>
            )}
            {rest.map((c) => header(c, "w-[12%]"))}
          </tr>
        </thead>
        <tbody>
          {shown.map((t, i) => (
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
                      {!overall && `, offense ${Math.round(t.offense)}, defense ${Math.round(t.defense)}`}
                    </span>
                  </div>
                </div>
              </td>
              <td className="tabular-nums max-md:text-right">{cell(t, lead.key)}</td>
              {overall && (
                <td className="pr-12 max-lg:hidden">
                  <RangeBar rating={t.rating} low={t.low} high={t.high} />
                </td>
              )}
              {rest.map((c) => (
                <td key={c.key} className="tabular-nums max-md:hidden">
                  {cell(t, c.key)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
