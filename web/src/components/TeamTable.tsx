"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useState } from "react";

import type { TeamRow } from "@/lib/data/team";
import type { Breakdown } from "@/lib/data/team-why";
import { teamHref } from "@/lib/paths";
import { record } from "@/lib/record";
import { nickname } from "@/lib/teams";
import { readUrl, writeUrl } from "@/lib/url-state";

import { pointsHex, signed } from "./Breakdown";
import { Grade } from "./Grade";
import { TeamLogo } from "./TeamLogo";

type Key = "rating" | "grade" | "offense" | "defense" | "specialTeams" | "wins" | "pointDiff";
type Column = { key: Key; label: string; short: string };

const PHASES: Column[] = [
  { key: "offense", label: "Offense", short: "Off" },
  { key: "defense", label: "Defense", short: "Def" },
  { key: "specialTeams", label: "Special teams", short: "ST" },
];
// Phones keep the grades and leave these two to wider screens.
const RECORD: Column = { key: "wins", label: "Record", short: "Record" };
const POINT_DIFF: Column = { key: "pointDiff", label: "Point diff.", short: "Diff." };
type Conference = "All" | "AFC" | "NFC";
const WIDE_ONLY = new Set<Key>(["wins", "pointDiff"]);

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
  const lead: Column = why
    ? { key: "rating", label: "Overall", short: "Ovr" }
    : { key: "grade", label: `${season} grade`, short: "Grade" };
  const columns: Column[] = [lead, ...PHASES, RECORD, ...(why ? [] : [POINT_DIFF])];
  const [conference, setConference] = useState<Conference>("All");
  const [sort, setSort] = useState<{ key: Key; asc: boolean }>({ key: lead.key, asc: false });
  useLayoutEffect(() => {
    const url = readUrl();
    const picked = url.get("conference");
    if (picked === "AFC" || picked === "NFC") setConference(picked);
    const column = columns.find((c) => c.key === url.get("sort"));
    if (column) setSort({ key: column.key, asc: url.get("order") === "asc" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);
  const filterBy = (c: Conference) => {
    setConference(c);
    writeUrl({ conference: c === "All" ? null : c });
  };
  const sortBy = (key: Key) => {
    const asc = sort.key === key && !sort.asc;
    setSort({ key, asc });
    writeUrl({ sort: key === lead.key && !asc ? null : key, order: asc ? "asc" : null });
  };

  const value = (t: TeamRow, key: Key): number => {
    if (key === "wins") return (t.wins + t.ties / 2) / Math.max(1, t.games);
    if (why && (key === "offense" || key === "defense" || key === "specialTeams")) {
      const { [key]: points, change } = why[t.id];
      // The offense as it is today, so a new quarterback counts here and the three add up to the Overall.
      return key === "offense" && change ? Math.round((points + change.points) * 10) / 10 : points;
    }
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
        <span className="text-[16px] font-semibold max-[349px]:text-[15px] md:text-[18px]" style={{ color: pointsHex(points) }}>
          {signed(points)}
        </span>
      );
    }
    return <Grade value={t[key]} className={key === lead.key ? "text-[24px] md:text-[26px]" : "text-[17px] md:text-[20px]"} />;
  };

  // Phones: enough for "+10.9" and the longest nickname. The grades view has a column more.
  const width = (c: Column) =>
    WIDE_ONLY.has(c.key)
      ? "max-md:hidden md:w-[11%]"
      : `${c === lead ? "w-[44px]" : c.key === "offense" ? "w-[52px]" : "w-[46px]"} sm:w-[14%] ${!why ? "md:w-[11%]" : c.key === "specialTeams" ? "md:w-[16%]" : "md:w-[13%]"}`;
  const [phone, full] = why ? ["md:hidden", "max-md:hidden"] : ["lg:hidden", "max-lg:hidden"];

  const header = (c: Column) => {
    const on = sort.key === c.key;
    const Arrow = sort.asc ? ArrowUp : ArrowDown;
    return (
      <th
        key={c.key}
        scope="col"
        aria-sort={on ? (sort.asc ? "ascending" : "descending") : undefined}
        className={`p-0 text-right font-medium ${WIDE_ONLY.has(c.key) ? "max-md:hidden" : ""}`}
      >
        <button
          type="button"
          aria-label={c.label.startsWith(c.short) ? c.label : `${c.short}, ${c.label}`}
          onClick={() => sortBy(c.key)}
          className={`inline-flex h-11 w-full items-center justify-end gap-0.5 whitespace-nowrap transition-colors hover:text-ink md:gap-1 ${on ? "text-ink" : ""}`}
        >
          {on && <Arrow size={14} aria-hidden className="shrink-0" />}
          <span className={phone}>{c.short}</span>
          <span className={full}>{c.label}</span>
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
            onClick={() => filterBy(c)}
            className="control"
          >
            {c}
          </button>
        ))}
      </div>
      <table className="mt-4 w-full table-fixed border-collapse text-left">
        <colgroup>
          <col className="w-6 max-[379px]:hidden sm:w-12" />
          <col />
          {columns.map((c) => (
            <col key={c.key} className={width(c)} />
          ))}
        </colgroup>
        <thead className="sticky top-0 z-10 bg-page text-[14px] text-soft">
          {why && (
            <tr>
              <td className="p-0 max-[379px]:hidden" />
              <td className="p-0" />
              <td className="p-0" />
              <th scope="colgroup" colSpan={3} className="p-0 pl-3 pt-3 font-medium md:pl-10">
                <span className="block border-b border-line pb-1.5 text-center">Points vs. average</span>
              </th>
              <td className="p-0 max-md:hidden" />
            </tr>
          )}
          <tr className="border-b border-line">
            <th scope="col" className="p-0 max-[379px]:hidden">
              <span className="sr-only">Rank</span>
            </th>
            <th scope="col" className="p-0 font-medium">
              Team
            </th>
            {columns.map(header)}
          </tr>
        </thead>
        <tbody>
          {shown.map((t, i) => (
            <tr key={t.id} className="row-link relative h-[60px] border-b border-line md:h-16">
              <td className="p-0 text-[14px] tabular-nums text-dim max-[379px]:hidden sm:pl-1 sm:text-[15px]">
                {i + 1}
              </td>
              <td className="p-0">
                <Link
                  href={teamHref(t.abbr, season, latest)}
                  aria-label={t.name}
                  className="flex items-center gap-2 text-[16px] font-medium after:absolute max-[349px]:text-[15px] after:inset-0 sm:gap-3 sm:text-[17px]"
                >
                  <span className="shrink-0 max-[349px]:hidden sm:hidden">
                    <TeamLogo abbr={t.abbr} size={28} />
                  </span>
                  <span className="shrink-0 max-sm:hidden">
                    <TeamLogo abbr={t.abbr} size={40} />
                  </span>
                  <span className="lg:hidden">{nickname(t.abbr)}</span>
                  <span className="max-lg:hidden">{t.name}</span>
                </Link>
              </td>
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={`p-0 text-right tabular-nums ${WIDE_ONLY.has(c.key) ? "max-md:hidden" : ""}`}
                >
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
