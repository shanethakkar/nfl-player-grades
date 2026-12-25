"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import type { BoardRow, RankBy } from "@/lib/data/board";
import { COMPONENTS, position as positionInfo } from "@/lib/positions";
import { gradeHex } from "@/lib/grade";
import { initial } from "@/lib/names";
import { shares } from "@/lib/scale";
import { nickname } from "@/lib/teams";
import { readUrl, writeUrl } from "@/lib/url-state";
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

/** `list` is for phones: who is good, without the numbers. Wider screens show `stats` for it. */
type View = "list" | "stats" | "advanced";

/** Kept while moving between positions, until the page is reloaded. */
let lastView: View = "list";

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
  const [view, setView] = useState<View>(lastView);
  const advanced = view === "advanced";
  // On phones, the list across all positions has no stats to switch to.
  const plain = !position || view === "list";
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

  useLayoutEffect(() => {
    const url = readUrl();
    const picked = url.get("view");
    // An address that names a view wins. Otherwise keep the one from the last position.
    const opened = picked === "stats" || picked === "advanced" ? picked : lastView;
    if (position) {
      lastView = opened;
      setView(opened);
      writeUrl({ view: opened === "list" ? null : opened });
    }
    const key = url.get("sort");
    const known = key === by || (position && statColumns(position, opened === "advanced").some((c) => c.key === key));
    if (key && known) setSort({ key, asc: url.get("order") === "asc" });
    if (url.get("limited") === "show") setShowAll(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);

  const changeSort = (key: string, asc: boolean) => {
    setSort({ key, asc });
    writeUrl({ sort: key === by && !asc ? null : key, order: asc ? "asc" : null });
  };
  const show = (v: View) => {
    lastView = v;
    setView(v);
    writeUrl({ view: v === "list" ? null : v });
    // The list has no headings to sort by, and the two sets of stats don't overlap.
    if (v !== view && !(view === "list" && v === "stats") && sort.key !== by) changeSort(by, false);
  };
  const sortBy = (c: Column) => {
    // Wide screens show the stats for `list` too. A phone needs `stats` to see what the order means.
    if (c !== lead && view === "list") show("stats");
    changeSort(c.key, sort.key === c.key ? !sort.asc : !!c.lowFirst);
  };
  const showLimited = () => {
    setShowAll(!showAll);
    writeUrl({ limited: showAll ? null : "show" });
  };
  const byRank = sort.key === by && !sort.asc;

  // Up to four stats fit beside the name on a phone. Longer sets scroll sideways
  // below desktop width, under a frozen player and grade and with the headings
  // kept in step. The player column takes any spare width, so nothing scrolls
  // when everything fits.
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
    const width = headings.current.querySelector<HTMLElement>("[data-stat]")!.getBoundingClientRect().width;
    const columns = headings.current.scrollLeft / width;
    body.current.scrollLeft = width * (moved > 0 ? Math.ceil(columns) : Math.floor(columns));
    onBodyScroll();
  };
  const PLAYER = "frozen max-xl:sticky max-xl:left-0 max-xl:z-[2] max-xl:bg-page max-xl:w-[var(--player)]";
  const LEAD =
    "frozen max-xl:sticky max-xl:left-[var(--player)] max-xl:z-[1] max-xl:bg-page max-xl:w-[var(--lead)] max-xl:pr-2 max-xl:after:absolute max-xl:after:inset-y-0 max-xl:after:right-0 max-xl:after:w-px max-xl:after:bg-line";
  const table = `calc(var(--player) + var(--lead) + ${stats.length} * var(--stat))`;

  const sortButton = (c: Column, phone: boolean) => {
    const on = sort.key === c.key;
    const Arrow = sort.asc ? ArrowUp : ArrowDown;
    return phone ? (
      <button
        type="button"
        aria-label={`${c.short}, sort by ${c.label}`}
        onClick={() => sortBy(c)}
        className={`flex h-14 w-full flex-col items-end justify-end pb-2 text-right text-[13px] md:text-[14px] focus-visible:[outline-offset:-2px] leading-[1.15] ${on ? "text-ink" : ""} ${c === lead ? "" : scrolls ? "pl-1.5 md:pl-3" : "min-w-[30px] pl-2 min-[380px]:pl-4"}`}
      >
        {on && <Arrow size={13} aria-hidden className="mb-0.5" />}
        {scrolls ? (
          <>
            <span className="md:hidden">{c.short}</span>
            <span className="max-md:hidden">{c.label}</span>
          </>
        ) : (
          c.short
        )}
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
      {scrolls ? (
        <span className="xl:hidden">{c.label}</span>
      ) : (
        <span className="md:hidden">{sortButton(c, true)}</span>
      )}
      <span className={scrolls ? "max-xl:hidden" : "max-md:hidden"}>{sortButton(c, false)}</span>
    </th>
  );

  const viewButton = (v: View, label: string, on: boolean, className: string) => (
    <button type="button" aria-pressed={on} onClick={() => show(v)} className={`control whitespace-nowrap max-[349px]:px-4 ${className}`}>
      {label}
    </button>
  );

  const who = isLine ? "Team" : "Player";

  return (
    <div
      className="[--lead:44px] [--name:94px] [--stat:clamp(60px,calc((100cqw-var(--name)-var(--lead))/2.7),84px)] [container-type:inline-size] min-[350px]:[--name:106px] min-[380px]:[--name:116px] md:[--lead:60px] md:[--name:264px] md:[--stat:var(--tablet)] lg:[--stat:76px]"
      style={{
        // Five stats fit a tablet. With more, the fifth is cut off, so it is clear there is more to see.
        "--tablet": stats.length > 5 ? "calc((100cqw - var(--name) - var(--lead)) / 4.75)" : "76px",
        "--player": `max(var(--name), calc(100cqw - var(--lead) - ${stats.length} * var(--stat)))`,
      } as React.CSSProperties}
    >
      {position && (
        <div role="group" aria-label="View" className="flex gap-1.5">
          {viewButton("list", "List", view === "list", "md:hidden")}
          {viewButton("stats", `${season} stats`, view === "stats", "md:hidden")}
          {viewButton("stats", `${season} stats`, !advanced, "max-md:hidden")}
          {viewButton("advanced", "Advanced", advanced, "md:hidden")}
          {viewButton("advanced", "Advanced stats", advanced, "max-md:hidden")}
        </div>
      )}

      {scrolls && (
        <div
          ref={headings}
          onScroll={onHeadingScroll}
          className="sticky top-0 z-10 mt-3 overflow-hidden border-b border-line bg-page text-[13px] font-medium text-soft md:text-[14px] xl:hidden"
        >
          <div className="flex" style={{ width: table }}>
            <span className={`flex shrink-0 items-end pb-2 leading-[1.15] ${PLAYER}`}>{who}</span>
            <span className={`shrink-0 ${LEAD}`}>{sortButton(lead, true)}</span>
            {stats.map((c) => (
              <span key={c.key} data-stat className="w-[var(--stat)] shrink-0">
                {sortButton(c, true)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div
        className={scrolls ? "max-xl:scroll-x max-xl:snap-x max-xl:scroll-pl-[calc(var(--player)+var(--lead))]" : ""}
        ref={body}
        onScroll={onBodyScroll}
      >
        <table
          className={`w-full border-collapse text-left ${scrolls ? "max-xl:w-[var(--table)] max-xl:table-fixed xl:mt-3" : "mt-3"}`}
          style={{ "--table": table } as React.CSSProperties}
        >
          {scrolls && (
            <colgroup className="xl:hidden">
              <col className="w-[var(--player)]" />
              <col className="w-[var(--lead)]" />
              {stats.map((c) => (
                <col key={c.key} className="w-[var(--stat)]" />
              ))}
            </colgroup>
          )}
          <thead
            className={`bg-page text-[13px] text-soft md:text-[14px] ${scrolls ? "max-xl:sr-only xl:sticky xl:top-0 xl:z-10" : plain ? "max-md:sr-only md:sticky md:top-0 md:z-10" : "sticky top-0 z-10"}`}
          >
            <tr className="border-b border-line">
              <th scope="col" className="w-12 font-medium max-md:hidden">
                <span className="sr-only">Rank</span>
              </th>
              <th scope="col" className="font-medium max-md:p-0 max-md:pb-2 max-md:align-bottom">
                {who}
              </th>
              {!position && (
                <th scope="col" className="px-0 font-medium md:min-w-24">
                  Position
                </th>
              )}
              {!isLine && (
                <th
                  scope="col"
                  className={`px-0 font-medium ${position ? "w-20 max-md:hidden md:pr-4" : "md:min-w-40"}`}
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
              {stats.map((c) =>
                header(c, "text-right md:pl-2 md:[&_button]:flex-row-reverse"),
              )}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => {
              const name = r.name;
              const short = isLine && r.team ? nickname(r.team) : initial(name).replace(" ", "\u00a0");
              const about = [
                !position && r.position && positionInfo(r.position).tab,
                !isLine && r.team && nickname(r.team),
                r.limited && "limited snaps",
              ]
                .filter(Boolean)
                .join(", ");
              const rank = r.ranked || !byRank ? i + 1 : "";
              return (
                <tr key={`${r.id}-${r.position ?? ""}`} className={`row-link relative border-b border-line ${plain ? "max-md:h-[74px]" : "max-md:h-[56px]"} ${scrolls ? "md:max-xl:h-[72px]" : ""}`}>
                  <td className={`w-12 py-3 pl-1 text-[15px] tabular-nums text-dim ${scrolls ? "max-xl:hidden" : "max-md:hidden"}`}>{rank}</td>
                  <td
                    className={
                      scrolls
                        ? `max-xl:p-0 xl:w-[26%] xl:max-w-0 xl:py-3 xl:pr-3 ${PLAYER}`
                        : `max-md:w-full max-md:p-0 md:max-w-0 md:py-3 md:pr-3 ${position ? "md:w-[26%]" : "md:w-full"}`
                    }
                  >
                    <div className={`flex items-center md:gap-3 ${scrolls ? "max-xl:pr-2" : ""}`}>
                      <span
                        className={`w-[22px] shrink-0 tabular-nums text-dim ${scrolls ? "text-[15px] max-md:hidden xl:hidden" : `md:hidden ${plain ? "mr-2 text-[15px]" : "text-[13px] leading-tight max-[349px]:hidden"}`}`}
                      >
                        {rank}
                      </span>
                      <Portrait
                        portrait={r.portrait}
                        team={r.team}
                        className={`h-12 w-12 rounded-xl ${plain ? "max-md:mr-3" : "max-md:hidden"}`}
                        logoSize={26}
                      />
                      <div className="min-w-0">
                        {r.href ? (
                          <Link
                            href={r.href as never}
                            prefetch={false}
                            aria-label={name}
                            className={`block font-medium leading-tight after:absolute after:inset-0 md:text-[17px] ${plain ? "text-[17px]" : "text-[15px] max-[379px]:text-[14px]"} ${scrolls ? "max-xl:after:w-[100cqw] xl:truncate xl:leading-normal" : "md:truncate md:leading-normal"}`}
                          >
                            <span className="md:hidden">{plain ? name : short}</span>
                            <span className={position ? "max-md:hidden lg:hidden" : "hidden"}>{short}</span>
                            <span className={position ? "max-lg:hidden" : "max-md:hidden"}>{name}</span>
                          </Link>
                        ) : (
                          <span className="block text-[17px] font-medium leading-tight md:truncate">{name}</span>
                        )}
                        {plain && about && (
                          <span className="mt-0.5 block text-[14px] leading-tight text-soft md:hidden">{about}</span>
                        )}
                      </div>
                      {scrolls && r.team && (
                        <span className="ml-auto max-md:hidden xl:hidden">
                          <TeamLogo abbr={r.team} size={28} decorative={false} />
                        </span>
                      )}
                    </div>
                  </td>
                  {!position && (
                    <td className="px-0 text-[16px] text-soft max-md:hidden">
                      {r.position && positionInfo(r.position).tab}
                    </td>
                  )}
                  {!isLine && (
                    <td className={`px-0 ${scrolls ? "pr-4 max-xl:hidden" : position ? "max-md:hidden md:pr-4" : "max-md:hidden"}`}>
                      {r.team && (
                        <span className="flex items-center gap-2.5">
                          <TeamLogo abbr={r.team} size={28} decorative={false} />
                          {!position && <span className="text-[16px] text-soft">{nickname(r.team)}</span>}
                        </span>
                      )}
                    </td>
                  )}
                  <td className={`md:text-[26px] ${plain ? "max-md:text-[26px]" : "max-md:text-[22px]"} ${scrolls ? `max-xl:p-0 max-xl:text-right xl:py-3 ${LEAD}` : "max-md:p-0 max-md:pl-3 max-md:text-right md:py-3"}`}>
                    {lead.show(r)}
                  </td>
                  {overall && (
                    <td className={`max-md:hidden ${rangeWidth} ${position ? "pr-8" : ""}`}>
                      {r.rating != null && <RangeBar rating={r.rating} low={r.low!} high={r.high!} />}
                    </td>
                  )}
                  {stats.map((c) => (
                    <td
                      key={c.key}
                      className={`text-right text-[15px] tabular-nums md:text-[16px] ${plain ? "max-md:hidden" : ""} ${scrolls ? "max-xl:w-[var(--stat)] max-xl:snap-start max-xl:p-0 xl:pl-2" : "max-md:py-0 max-md:pr-0 max-md:pl-2 min-[380px]:max-md:pl-4 md:pl-2"}`}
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
        <button type="button" onClick={showLimited} className="control mt-6">
          {showAll ? "Hide" : "Show"} {unranked} players with limited snaps
        </button>
      )}
    </div>
  );
}
