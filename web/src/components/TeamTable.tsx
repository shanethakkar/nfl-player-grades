"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useMemo, useState } from "react";

import type { TeamRow } from "@/lib/data/team";
import type { Breakdown, Rates } from "@/lib/data/team-why";
import { getDetail, setAdvanced, useDetail } from "@/lib/detail";
import { AVERAGE, fmtGrade, gradeHex } from "@/lib/grade";
import { teamHref } from "@/lib/paths";
import { record } from "@/lib/record";
import { zToGrade } from "@/lib/scale";
import { signed } from "@/lib/signed";
import { nickname } from "@/lib/teams";
import { readUrl, writeUrl } from "@/lib/url-state";

import { pointsHex } from "./Breakdown";
import { Grade } from "./Grade";
import { TeamLogo } from "./TeamLogo";
import { TeamMap } from "./TeamMap";

type Key = "rating" | "grade" | "offense" | "defense" | "specialTeams" | "wins" | "pointDiff" | Rate;
type Rate = "offenseEpa" | "offenseSuccess" | "defenseEpa" | "defenseSuccess" | "stEpa";
type Column = { key: Key; label: string; short: string; about?: string; phone?: string };

const PHASES: Column[] = [
  { key: "offense", label: "Offense", short: "Off" },
  { key: "defense", label: "Defense", short: "Def" },
  { key: "specialTeams", label: "Special teams", short: "ST" },
];
// The advanced view. Phones get expected points and leave success rate to wider screens.
const RATES: (Column & { key: Rate })[] = [
  { key: "offenseEpa", label: "EPA / play", short: "EPA", phone: "Off", about: "Offense, EPA per play" },
  { key: "offenseSuccess", label: "Success", short: "Success", about: "Offense, success rate" },
  { key: "defenseEpa", label: "EPA / play", short: "EPA", phone: "Def", about: "Defense, EPA per play allowed" },
  { key: "defenseSuccess", label: "Success", short: "Success", about: "Defense, success rate allowed" },
  { key: "stEpa", label: "EPA / game", short: "EPA", phone: "ST", about: "Special teams, EPA per game" },
];
const rate = (r: Rates, key: Rate): number =>
  ({
    offenseEpa: r.offense.epa,
    offenseSuccess: r.offense.success,
    defenseEpa: r.defense.epa,
    defenseSuccess: r.defense.success,
    stEpa: r.st ?? 0,
  })[key];
const isRate = (key: Key): key is Rate => RATES.some((r) => r.key === key);
/** Smaller is better for what a defense gives up. */
const lowFirst = (key: Key) => key === "defenseEpa" || key === "defenseSuccess";
const showRate = (v: number, key: Rate) => {
  if (key.endsWith("Success")) return `${(v * 100).toFixed(1)}%`;
  return signed(v, key === "stEpa" ? 1 : 2);
};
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
  rates,
}: {
  rows: TeamRow[];
  season: number;
  latest: number;
  why?: Record<number, Breakdown>;
  rates: Record<number, Rates>;
}) {
  const advanced = useDetail() === "advanced";
  const lead: Column = why
    ? { key: "rating", label: "Overall", short: "Ovr" }
    : { key: "grade", label: `${season} grade`, short: "Grade" };
  const columnsFor = (inDetail: boolean): Column[] =>
    inDetail ? [lead, ...RATES, RECORD] : [lead, ...PHASES, RECORD, ...(why ? [] : [POINT_DIFF])];
  const columns = columnsFor(advanced);
  const [conference, setConference] = useState<Conference>("All");
  const [map, setMap] = useState(false);
  const [picked, setSort] = useState<{ key: Key; asc: boolean }>({ key: lead.key, asc: false });
  // Basic and advanced have different columns, so a sort can lose its column.
  const sort = columns.some((c) => c.key === picked.key) ? picked : { key: lead.key, asc: false };
  useLayoutEffect(() => {
    const url = readUrl();
    const side = url.get("conference");
    if (side === "AFC" || side === "NFC") setConference(side);
    setMap(url.get("show") === "map");
    const column = columnsFor(getDetail() === "advanced").find((c) => c.key === url.get("sort"));
    if (column) setSort({ key: column.key, asc: url.get("order") === "asc" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, []);
  const show = (view: "Basic" | "Advanced" | "Map") => {
    setMap(view === "Map");
    writeUrl({ show: view === "Map" ? "map" : null });
    if (view !== "Map") setAdvanced(view === "Advanced");
  };
  const filterBy = (c: Conference) => {
    setConference(c);
    writeUrl({ conference: c === "All" ? null : c });
  };
  const sortBy = (key: Key) => {
    const asc = sort.key === key ? !sort.asc : lowFirst(key);
    setSort({ key, asc });
    writeUrl({ sort: key === lead.key && !asc ? null : key, order: asc ? "asc" : null });
  };
  // Colours compare a team with the other 31, on the grade scale.
  const colors = useMemo(() => {
    const all = Object.values(rates);
    return Object.fromEntries(
      RATES.map(({ key }) => {
        const values = all.map((r) => rate(r, key));
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        const spread = Math.sqrt(values.reduce((t, v) => t + (v - mean) ** 2, 0) / values.length) || 1;
        return [key, (v: number) => gradeHex(zToGrade(((v - mean) / spread) * (lowFirst(key) ? -1 : 1)))];
      }),
    ) as Record<Rate, (v: number) => string>;
  }, [rates]);

  const value = (t: TeamRow, key: Key): number => {
    if (key === "wins") return (t.wins + t.ties / 2) / Math.max(1, t.games);
    if (why && (key === "offense" || key === "defense" || key === "specialTeams")) {
      const { [key]: points, change } = why[t.id];
      // The offense as it is today, so a new quarterback counts here and the three add up to the Overall.
      return key === "offense" && change ? Math.round((points + change.points) * 10) / 10 : points;
    }
    return isRate(key) ? rate(rates[t.id], key) : (t[key] ?? 0);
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
    if (isRate(key)) {
      const v = rate(rates[t.id], key);
      return (
        <span className="text-[15px] font-medium md:text-[17px]" style={{ color: colors[key](v) }}>
          {showRate(v, key)}
        </span>
      );
    }
    if (why && key !== "rating") {
      const points = value(t, key);
      return (
        <span className="text-[16px] font-semibold max-[349px]:text-[15px] md:text-[18px]" style={{ color: pointsHex(points) }}>
          {signed(points, 1)}
        </span>
      );
    }
    return <Grade value={t[key]} className={key === lead.key ? "text-[24px] md:text-[26px]" : "text-[17px] md:text-[20px]"} />;
  };

  // Phones: enough for "+10.9" and the longest nickname. The grades view has a column more.
  const hidden = (key: Key) =>
    WIDE_ONLY.has(key) ? "max-md:hidden" : key.endsWith("Success") ? "max-sm:hidden" : "";
  const width = (c: Column) =>
    advanced
      ? `${c === lead ? "w-[44px]" : c.key === "offenseEpa" ? "w-[52px]" : "w-[46px]"} ${hidden(c.key)} sm:w-[10%]`
      : WIDE_ONLY.has(c.key)
      ? "max-md:hidden md:w-[11%]"
      : `${c === lead ? "w-[44px]" : c.key === "offense" ? "w-[52px]" : "w-[46px]"} sm:w-[14%] ${!why ? "md:w-[11%]" : c.key === "specialTeams" ? "md:w-[16%]" : "md:w-[13%]"}`;
  const [phone, full] = why && !advanced ? ["md:hidden", "max-md:hidden"] : ["lg:hidden", "max-lg:hidden"];

  const header = (c: Column) => {
    const on = sort.key === c.key;
    const Arrow = sort.asc ? ArrowUp : ArrowDown;
    return (
      <th
        key={c.key}
        scope="col"
        aria-sort={on ? (sort.asc ? "ascending" : "descending") : undefined}
        className={`p-0 text-right font-medium ${hidden(c.key)}`}
      >
        <button
          type="button"
          aria-label={c.about ?? (c.label.startsWith(c.short) ? c.label : `${c.short}, ${c.label}`)}
          onClick={() => sortBy(c.key)}
          className={`inline-flex h-11 w-full items-center justify-end gap-0.5 whitespace-nowrap transition-colors hover:text-ink md:gap-1 ${on ? "text-ink" : ""}`}
        >
          {on && <Arrow size={14} aria-hidden className={`shrink-0 ${c.short === "Success" ? "max-md:hidden" : ""}`} />}
          {c.phone && <span className="sm:hidden">{c.phone}</span>}
          <span className={`${phone} ${c.phone ? "max-sm:hidden" : ""}`}>{c.short}</span>
          <span className={full}>{c.label}</span>
        </button>
      </th>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap justify-between gap-x-6 gap-y-3">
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
        <div role="group" aria-label="View" className="flex gap-1.5">
          {(["Basic", "Advanced", "Map"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={map ? v === "Map" : v === (advanced ? "Advanced" : "Basic")}
              onClick={() => show(v)}
              className="control px-4 max-[359px]:px-3 max-[359px]:text-[14px]"
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {map && (
        <TeamMap
          teams={rows.map((t) => ({
            team: t,
            offense: value(t, "offense"),
            defense: value(t, "defense"),
            faded: conference !== "All" && t.conference !== conference,
          }))}
          average={why ? 0 : AVERAGE}
          format={(v) => (why ? signed(v, 1) : fmtGrade(v))}
          season={season}
          latest={latest}
        />
      )}
      <table className={`mt-4 w-full table-fixed border-collapse text-left ${map ? "hidden" : ""}`}>
        <colgroup>
          <col className="w-6 max-[379px]:hidden sm:w-12" />
          <col />
          {columns.map((c) => (
            <col key={c.key} className={width(c)} />
          ))}
        </colgroup>
        <thead className="sticky top-0 z-10 bg-page text-[14px] text-soft">
          {advanced && (
            <tr className="sm:hidden">
              <td className="p-0 max-[379px]:hidden" />
              <td className="p-0" />
              <td className="p-0" />
              <th scope="colgroup" colSpan={3} className="p-0 pl-3 pt-3 font-medium">
                <span className="block border-b border-line pb-1.5 text-center">EPA</span>
              </th>
            </tr>
          )}
          {advanced && (
            <tr className="max-sm:hidden">
              <td className="p-0" />
              <td className="p-0" />
              <td className="p-0" />
              {["Offense", "Defense"].map((side) => (
                <th key={side} scope="colgroup" colSpan={2} className="p-0 pl-3 pt-3 font-medium md:pl-8">
                  <span className="block border-b border-line pb-1.5 text-center">{side}</span>
                </th>
              ))}
              <th scope="colgroup" className="whitespace-nowrap p-0 pl-3 pt-3 text-right font-medium">
                <span className="block border-b border-line pb-1.5">
                  <span className="lg:hidden">Special</span>
                  <span className="max-lg:hidden">Special teams</span>
                </span>
              </th>
              <td className="p-0 max-md:hidden" />
            </tr>
          )}
          {why && !advanced && (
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
                  <span className={advanced ? "xl:hidden" : "lg:hidden"}>{nickname(t.abbr)}</span>
                  <span className={advanced ? "max-xl:hidden" : "max-lg:hidden"}>{t.name}</span>
                </Link>
              </td>
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={`p-0 text-right tabular-nums ${hidden(c.key)}`}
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
