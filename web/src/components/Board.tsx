"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";

import type { BoardRow, RankBy } from "@/lib/data/board";
import { COMPONENTS, position as positionInfo } from "@/lib/positions";
import { gradeHex } from "@/lib/grade";
import { initial } from "@/lib/names";
import { shares } from "@/lib/scale";
import { nickname } from "@/lib/teams";
import { WEIGHTS } from "@/lib/weights";

import { Grade, RangeBar } from "./Grade";
import { Portrait } from "./Portrait";
import { TeamLogo } from "./TeamLogo";

type Row = BoardRow & { position?: string };

type Column = {
  key: string;
  label: string;
  /** For phones. */
  short: string;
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
      short: s.short ?? s.label,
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
      short: c.phone ?? c.short,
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

/** Laptops and tablets drop the lightest stats so names keep their room. Phones scroll to them. */
const phoneOrWide = (i: number) => (i < 4 ? "" : i < 6 ? "md:max-lg:hidden" : "md:max-xl:hidden");

/** The leaderboard. `position` null is the list across all positions. */
export function Board({
  rows,
  position,
  season,
  by,
}: {
  rows: Row[];
  position: string | null;
  season: number;
  by: RankBy;
}) {
  const isLine = position === "OL";
  const overall = by === "rating";
  const [advanced, setAdvanced] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [sort, setSort] = useState({ key: by as string, asc: false });

  const lead: Column = {
    key: by,
    label: overall ? "Overall" : `${season} grade`,
    short: overall ? "Ovr" : "Grade",
    get: (r) => r[by],
    show: (r) => <Grade value={r[by]} />,
  };
  const stats = useMemo(
    () => (position ? statColumns(position, advanced) : []),
    [position, advanced],
  );
  const rangeWidth = stats.length > 6 ? "md:hidden" : stats.length > 4 ? "max-xl:hidden" : "max-lg:hidden";
  const unranked = rows.filter((r) => !r.ranked).length;

  const shown = useMemo(() => {
    const column = [lead, ...stats].find((c) => c.key === sort.key) ?? lead;
    return rows
      .filter((r) => showAll || r.ranked)
      .sort((a, b) => {
        // A stat from a handful of snaps doesn't belong at the top of a list.
        if (column !== lead && a.limited !== b.limited) return Number(a.limited) - Number(b.limited);
        const x = column.get(a);
        const y = column.get(b);
        if (x == null || y == null) return Number(x == null) - Number(y == null);
        return sort.asc ? x - y : y - x;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `lead` only depends on the page
  }, [rows, showAll, sort, stats]);

  const sortBy = (c: Column) =>
    setSort((s) => (s.key === c.key ? { key: c.key, asc: !s.asc } : { key: c.key, asc: !!c.lowFirst }));
  const byRank = sort.key === by && !sort.asc;

  // Phones: up to four stats fit beside the name. More than that scroll sideways
  // under a frozen player and grade, with the headings kept in step. The widths
  // leave part of a third stat in view, so it is clear there is more to see.
  const scrolls = stats.length > 4;
  const headings = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const lined = useRef(0);
  const onBodyScroll = () => {
    if (!headings.current || !body.current) return;
    headings.current.scrollLeft = body.current.scrollLeft;
    lined.current = headings.current.scrollLeft;
  };
  // Focusing a half-hidden heading scrolls the headings on their own; bring the table along.
  const onHeadingScroll = () => {
    if (!headings.current || !body.current) return;
    const moved = headings.current.scrollLeft - lined.current;
    if (Math.abs(moved) <= 1) return;
    // To the next whole column, where the table settles anyway.
    const columns = headings.current.scrollLeft / 60;
    body.current.scrollLeft = 60 * (moved > 0 ? Math.ceil(columns) : Math.floor(columns));
    onBodyScroll();
  };
  const PLAYER = scrolls ? "max-md:sticky max-md:left-0 max-md:z-[2] max-md:bg-page max-md:w-[var(--player)]" : "";
  const LEAD = scrolls
    ? "max-md:sticky max-md:left-[var(--player)] max-md:z-[1] max-md:bg-page max-md:w-11 max-md:pr-2 max-md:after:absolute max-md:after:inset-y-0 max-md:after:right-0 max-md:after:w-px max-md:after:bg-line"
    : "";
  const STAT = scrolls ? "max-md:w-[60px] max-md:snap-start" : "max-md:pl-2 max-md:[&_button]:-ml-2 max-md:[&_button]:w-[calc(100%+0.5rem)] max-md:min-w-[34px]";

  const sortButton = (c: Column, phone: boolean) => {
    const on = sort.key === c.key;
    const Arrow = sort.asc ? ArrowUp : ArrowDown;
    return phone ? (
      <button
        type="button"
        aria-label={`${c.short}, sort by ${c.label}`}
        onClick={() => sortBy(c)}
        className={`flex h-14 w-full flex-col items-end justify-end pb-2 text-right text-[13px] focus-visible:[outline-offset:-2px] leading-[1.15] ${on ? "text-ink" : ""} ${scrolls && c !== lead ? "pl-1.5" : ""}`}
      >
        {on && <Arrow size={13} aria-hidden className="mb-0.5" />}
        {c.short}
      </button>
    ) : (
      <button
        type="button"
        title={c.title}
        onClick={() => sortBy(c)}
        className={`inline-flex h-11 items-center gap-1 whitespace-nowrap transition-colors hover:text-ink ${on ? "text-ink" : ""}`}
      >
        {c.label}
        <Arrow size={14} aria-hidden className={on ? "" : "invisible"} />
      </button>
    );
  };

  const header = (c: Column, className: string) => (
    <th
      key={c.key}
      scope="col"
      aria-sort={sort.key === c.key ? (sort.asc ? "ascending" : "descending") : undefined}
      className={`font-medium max-md:p-0 max-md:align-bottom md:h-11 ${className}`}
    >
      {scrolls ? <span className="md:hidden">{c.label}</span> : <span className="md:hidden">{sortButton(c, true)}</span>}
      <span className="max-md:hidden">{sortButton(c, false)}</span>
    </th>
  );

  const who = isLine ? "Team" : "Player";

  return (
    <div
      className="[--gutter:1rem] [--name:94px] min-[350px]:[--name:136px] min-[380px]:[--name:144px] sm:[--gutter:2rem]"
      style={{ "--player": `max(var(--name), calc(100vw - 2 * var(--gutter) - ${44 + 60 * stats.length}px))` } as React.CSSProperties}
    >
      {position && (
        <div role="group" aria-label="Stats shown" className="flex gap-1.5">
          {[false, true].map((a) => (
            <button
              key={String(a)}
              type="button"
              aria-pressed={advanced === a}
              onClick={() => {
                setAdvanced(a);
                if (stats.some((c) => c.key === sort.key)) setSort({ key: by, asc: false });
              }}
              className="control"
            >
              {a ? "Advanced stats" : `${season} stats`}
            </button>
          ))}
        </div>
      )}

      {scrolls && (
        <div
          ref={headings}
          onScroll={onHeadingScroll}
          className="sticky top-0 z-10 mt-3 overflow-hidden border-b border-line bg-page text-[13px] font-medium text-soft md:hidden"
        >
          <div className="flex" style={{ width: `calc(var(--player) + ${44 + 60 * stats.length}px)` }}>
            <span className={`flex shrink-0 items-end pb-2 ${PLAYER}`}>{who}</span>
            <span className={`shrink-0 ${LEAD}`}>{sortButton(lead, true)}</span>
            {stats.map((c) => (
              <span key={c.key} className="w-[60px] shrink-0">
                {sortButton(c, true)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div
        className={scrolls ? "max-md:scroll-x max-md:snap-x max-md:scroll-pl-[calc(var(--player)+44px)]" : ""}
        ref={body}
        onScroll={onBodyScroll}
      >
        <table
          className={`w-full border-collapse text-left ${scrolls ? "max-md:w-[var(--table)] max-md:table-fixed md:mt-3" : "mt-3"}`}
          style={{ "--table": `calc(var(--player) + ${44 + 60 * stats.length}px)` } as React.CSSProperties}
        >
          {scrolls && (
            <colgroup className="md:hidden">
              <col className="w-[var(--player)]" />
              <col className="w-11" />
              {stats.map((c) => (
                <col key={c.key} className="w-[60px]" />
              ))}
            </colgroup>
          )}
          <thead
            className={`bg-page text-[13px] text-soft md:sticky md:top-0 md:z-10 md:text-[14px] ${scrolls ? "max-md:sr-only" : "sticky top-0 z-10"}`}
          >
            <tr className="border-b border-line">
              <th scope="col" className="w-12 font-medium max-md:hidden">
                <span className="sr-only">Rank</span>
              </th>
              <th scope="col" className="font-medium max-md:p-0 max-md:pb-2 max-md:align-bottom">
                {who}
              </th>
              {!position && (
                <th scope="col" className="px-0 font-medium max-md:pb-2 max-md:align-bottom md:min-w-24">
                  <span className="md:hidden">Pos.</span>
                  <span className="max-md:hidden">Position</span>
                </th>
              )}
              {!isLine && (
                <th
                  scope="col"
                  className={`px-0 font-medium ${position ? "w-20 max-md:hidden md:pr-4" : "max-md:pb-2 max-md:pl-3 max-md:align-bottom md:min-w-40"}`}
                >
                  Team
                </th>
              )}
              {header(lead, `max-md:text-right ${overall ? "md:min-w-28" : "md:min-w-32"}`)}
              {overall && (
                <th scope="col" className={`font-medium max-md:hidden ${rangeWidth} ${position ? "w-[19%] pr-8" : "min-w-[300px]"}`}>
                  Likely range
                </th>
              )}
              {stats.map((c, i) =>
                header(c, `text-right md:pl-2 md:[&_button]:flex-row-reverse ${STAT} ${phoneOrWide(i)}`),
              )}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => {
              const name = r.name;
              const rank = r.ranked || !byRank ? i + 1 : "";
              return (
                <tr key={`${r.id}-${r.position ?? ""}`} className="row-link relative border-b border-line max-md:h-[60px]">
                  <td className="w-12 py-3 pl-1 text-[15px] tabular-nums text-dim max-md:hidden">{rank}</td>
                  <td
                    className={`max-md:p-0 md:max-w-0 md:py-3 md:pr-3 ${scrolls ? "" : "max-md:w-full"} ${PLAYER} ${position ? "md:w-[26%]" : "md:w-full"}`}
                  >
                    <div className={`flex items-center md:gap-3 ${scrolls ? "max-md:pr-2" : ""}`}>
                      <span
                        className={`w-[22px] shrink-0 text-[13px] tabular-nums text-dim md:hidden ${scrolls ? "hidden" : "max-[379px]:hidden"}`}
                      >
                        {rank}
                      </span>
                      <Portrait
                        portrait={r.portrait}
                        team={r.team}
                        className="h-9 w-9 rounded-lg max-md:mr-2 max-[379px]:h-8 max-[379px]:w-8 max-[349px]:hidden md:h-12 md:w-12 md:rounded-xl"
                        logoSize={26}
                      />
                      {r.href ? (
                        <Link
                          href={r.href as never}
                          prefetch={false}
                          aria-label={name}
                          className={`min-w-0 text-[15px] font-medium leading-tight after:absolute after:inset-0 max-[379px]:text-[14px] md:truncate md:text-[17px] md:leading-normal ${scrolls ? "max-md:after:w-[calc(100vw-2*var(--gutter))]" : ""}`}
                        >
                          <span className={position ? "lg:hidden" : "md:hidden"}>{!position ? name : isLine && r.team ? nickname(r.team) : initial(name).replace(" ", "\u00a0")}</span>
                          <span className={position ? "max-lg:hidden" : "max-md:hidden"}>{name}</span>
                        </Link>
                      ) : (
                        <span className="min-w-0 text-[15px] font-medium leading-tight md:truncate md:text-[17px]">
                          <span className="md:hidden">{r.team ? nickname(r.team) : name}</span>
                          <span className="max-md:hidden">{name}</span>
                        </span>
                      )}
                    </div>
                  </td>
                  {!position && (
                    <td className="px-0 text-[14px] text-soft md:text-[16px]">
                      {r.position && positionInfo(r.position).tab}
                    </td>
                  )}
                  {!isLine && (
                    <td className={`px-0 ${position ? "max-md:hidden md:pr-4" : "max-md:pl-3"}`}>
                      {r.team && (
                        <span className="flex items-center gap-2.5">
                          <TeamLogo abbr={r.team} size={28} decorative={false} />
                          {!position && <span className="text-[16px] text-soft max-md:hidden">{nickname(r.team)}</span>}
                        </span>
                      )}
                    </td>
                  )}
                  <td className={`max-md:p-0 max-md:text-right max-md:text-[22px] md:py-3 md:text-[26px] ${scrolls ? "" : "max-md:pl-3"} ${LEAD}`}>
                    {lead.show(r)}
                  </td>
                  {overall && (
                    <td className={`max-md:hidden ${rangeWidth} ${position ? "pr-8" : ""}`}>
                      {r.rating != null && <RangeBar rating={r.rating} low={r.low!} high={r.high!} />}
                    </td>
                  )}
                  {stats.map((c, n) => (
                    <td
                      key={c.key}
                      className={`text-right text-[15px] tabular-nums max-md:py-0 max-md:pr-0 md:pl-2 md:text-[16px] ${STAT} ${phoneOrWide(n)}`}
                    >
                      {c.show(r)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {unranked > 0 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="control mt-6">
          {showAll ? "Hide" : "Show"} {unranked} players with limited snaps
        </button>
      )}
    </div>
  );
}
