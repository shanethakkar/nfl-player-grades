"use client";

import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import type { BoardRow } from "@/lib/data/board";
import { COMPONENTS, position as positionInfo } from "@/lib/positions";
import { gradeHex } from "@/lib/grade";
import { shares } from "@/lib/scale";
import { nickname } from "@/lib/teams";
import { WEIGHTS } from "@/lib/weights";

import { Grade, RangeBar } from "./Grade";
import { Portrait } from "./Portrait";

type Row = BoardRow & { position?: string };

type Column = {
  key: string;
  label: string;
  title?: string;
  /** True when a smaller number is better, so the first click sorts ascending. */
  lowFirst?: boolean;
  get: (r: Row) => number | null;
  show: (r: Row) => React.ReactNode;
};

function statColumns(position: string, advanced: boolean): Column[] {
  if (!advanced) {
    return positionInfo(position).box.map((s) => ({
      key: s.key,
      label: s.label,
      lowFirst: s.key === "ints" || s.key === "sacks_allowed",
      get: (r) => r.box[s.key] ?? null,
      show: (r) => (r.box[s.key] == null ? "–" : s.format(r.box[s.key]!)),
    }));
  }
  return shares(position).map(({ name }) => {
    const c = COMPONENTS[name];
    return {
      key: name,
      label: c.short,
      title: `${c.label}. ${c.about}`,
      lowFirst: WEIGHTS[position][name] < 0,
      get: (r) => r.stats[name]?.value ?? null,
      show: (r) => {
        const s = r.stats[name];
        return s ? <span style={{ color: gradeHex(s.grade) }}>{c.format(s.value)}</span> : "–";
      },
    };
  });
}

/** The leaderboard. `position` null is the list across all positions. */
export function Board({
  rows,
  position,
  season,
}: {
  rows: Row[];
  position: string | null;
  season: number;
}) {
  const isLine = position === "OL";
  const [advanced, setAdvanced] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [sort, setSort] = useState({ key: isLine ? "grade" : "rating", asc: false });

  const lead: Column[] = [
    ...(isLine
      ? []
      : [{ key: "rating", label: "Rating", get: (r: Row) => r.rating, show: (r: Row) => <Grade value={r.rating} /> }]),
    { key: "grade", label: `${season} grade`, get: (r) => r.grade, show: (r) => <Grade value={r.grade} /> },
  ];
  const stats = useMemo(
    () => (position ? statColumns(position, advanced) : []),
    [position, advanced],
  );
  const limited = rows.filter((r) => !r.ranked).length;

  const shown = useMemo(() => {
    const column = [...lead, ...stats].find((c) => c.key === sort.key) ?? lead[0];
    return rows
      .filter((r) => showAll || r.ranked)
      .sort((a, b) => {
        const x = column.get(a);
        const y = column.get(b);
        if (x == null || y == null) return Number(x == null) - Number(y == null);
        return sort.asc ? x - y : y - x;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `lead` only depends on the page
  }, [rows, showAll, sort, stats]);

  const sortBy = (c: Column) =>
    setSort((s) => (s.key === c.key ? { key: c.key, asc: !s.asc } : { key: c.key, asc: !!c.lowFirst }));
  const byRank = sort.key === (isLine ? "grade" : "rating") && !sort.asc;

  const header = (c: Column, className: string) => {
    const on = sort.key === c.key;
    const Arrow = sort.asc ? ArrowUp : ArrowDown;
    return (
      <th
        key={c.key}
        scope="col"
        aria-sort={on ? (sort.asc ? "ascending" : "descending") : undefined}
        className={`h-11 font-medium ${className}`}
      >
        <button
          type="button"
          title={c.title}
          onClick={() => sortBy(c)}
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
      {position && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Stats shown" className="flex gap-1.5">
            {[false, true].map((a) => (
              <button
                key={String(a)}
                type="button"
                aria-pressed={advanced === a}
                onClick={() => {
                  setAdvanced(a);
                  if (stats.some((c) => c.key === sort.key)) setSort({ key: lead[0].key, asc: false });
                }}
                className="control"
              >
                {a ? "Advanced stats" : "Basic stats"}
              </button>
            ))}
          </div>
          {/* Phones have no column headings to tap. */}
          <span className="relative md:hidden">
            <select
              aria-label="Sort by"
              value={sort.key}
              onChange={(e) => {
                const c = [...lead, ...stats].find((x) => x.key === e.target.value)!;
                setSort({ key: c.key, asc: !!c.lowFirst });
              }}
              className="control appearance-none pr-11"
            >
              {[...lead, ...stats].map((c) => (
                <option key={c.key} value={c.key}>
                  Sort by {c.label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={18}
              aria-hidden
              className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-soft"
            />
          </span>
        </div>
      )}

      <table className="mt-3 w-full border-collapse text-left">
        <thead className="sticky top-0 z-10 bg-page text-[14px] text-soft max-md:hidden">
          <tr className="border-b border-line">
            <th scope="col" className="w-12 font-medium">
              <span className="sr-only">Rank</span>
            </th>
            <th scope="col" className="font-medium">
              {isLine ? "Team" : "Player"}
            </th>
            {header(lead[0], "w-24")}
            {!isLine && (
              <th scope="col" className="w-[19%] pr-8 font-medium max-lg:hidden">
                Likely range
              </th>
            )}
            {lead.slice(1).map((c) => header(c, "w-32"))}
            {stats.map((c) => header(c, "pl-2 text-right [&>button]:flex-row-reverse"))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={`${r.id}-${r.position ?? ""}`} className="row-link relative border-b border-line">
              <td className="w-9 py-3 pl-1 text-[15px] max-md:pt-[26px] max-md:align-top tabular-nums text-dim sm:w-12">
                {r.ranked || !byRank ? i + 1 : ""}
              </td>
              <td className="max-w-0 py-3 pr-3 max-md:w-full md:w-[30%]">
                <div className="flex items-center gap-3">
                  <Portrait portrait={r.portrait} team={r.team} className="h-12 w-12 rounded-xl" logoSize={28} />
                  <div className="min-w-0">
                    {r.href ? (
                      <Link
                        href={r.href as never}
                        prefetch={false}
                        className="block truncate text-[17px] font-medium after:absolute after:inset-0"
                      >
                        {r.name}
                      </Link>
                    ) : (
                      <span className="block truncate text-[17px] font-medium">{r.name}</span>
                    )}
                    <span className="block truncate text-[14px] leading-snug text-soft">
                      {isLine
                        ? null
                        : [r.position && positionInfo(r.position).tab, r.team && nickname(r.team)]
                            .filter(Boolean)
                            .join(", ")}
                      {!r.ranked && ", limited snaps"}
                    </span>
                  </div>
                </div>
                {/* Phones: the stats sit under the name instead of in columns. */}
                {position && (
                  <dl className="mt-2.5 flex flex-wrap gap-x-4 gap-y-2 pl-[60px] md:hidden">
                    {stats.slice(0, advanced ? 6 : 3).map((c) => (
                      <div key={c.key} className="min-w-0">
                        <dt className="truncate text-[13px] leading-tight text-dim">{c.label}</dt>
                        <dd className="text-[15px] tabular-nums">{c.show(r)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </td>
              <td className="py-3 align-top text-[26px] max-md:pt-4 max-md:text-right md:align-middle">
                {lead[0].show(r)}
                {!isLine && (
                  <span className="mt-1 block whitespace-nowrap text-[13px] leading-tight text-soft md:hidden">
                    {season}: {Math.round(r.grade)}
                  </span>
                )}
              </td>
              {!isLine && (
                <td className="pr-8 max-lg:hidden">
                  {r.rating != null && <RangeBar rating={r.rating} low={r.low!} high={r.high!} />}
                </td>
              )}
              {lead.slice(1).map((c) => (
                <td key={c.key} className="text-[19px] max-md:hidden">
                  {c.show(r)}
                </td>
              ))}
              {stats.map((c) => (
                <td key={c.key} className="pl-2 text-right text-[16px] tabular-nums max-md:hidden">
                  {c.show(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {limited > 0 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="control mt-6">
          {showAll ? "Hide" : "Show"} {limited} players with limited snaps
        </button>
      )}
    </div>
  );
}
