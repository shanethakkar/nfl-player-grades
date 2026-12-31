"use client";

import { useEffect, useRef, useState } from "react";

import type { PlayerSeason } from "@/lib/data/player";
import { AVERAGE, gradeHex, ordinal, scalePercent } from "@/lib/grade";
import { COMPONENTS, GAME_COLUMNS, position as positionInfo } from "@/lib/positions";
import { shares } from "@/lib/scale";
import { nickname } from "@/lib/teams";

import { DataTable } from "./DataTable";
import { Grade } from "./Grade";

const CHART_HEIGHT = 200;
const COLUMN = 52;

/**
 * Season grades over time. Picking a season shows what went into its grade.
 * `latestShown` means the page already leads with the latest grade, so it isn't repeated here.
 */
export function SeasonExplorer({ seasons, latestShown }: { seasons: PlayerSeason[]; latestShown: boolean }) {
  const [picked, setPicked] = useState(0);
  const chart = useRef<HTMLDivElement>(null);
  // Long careers scroll sideways on phones. Start at the latest season.
  useEffect(() => {
    if (chart.current) chart.current.scrollLeft = chart.current.scrollWidth;
  }, []);
  const s = seasons[picked];
  const info = positionInfo(s.position);
  const oldestFirst = seasons.map((x, i) => ({ ...x, i })).reverse();
  const parts = shares(s.position);
  // With a stat missing, the others carry more than their usual share.
  const complete = parts.every(({ name }) => s.stats[name]);
  const y = (grade: number) => CHART_HEIGHT - 24 - (scalePercent(grade) / 100) * (CHART_HEIGHT - 48);

  return (
    <div>
      {seasons.length > 1 && (
        <div className="relative rounded-3xl bg-surface p-3 sm:p-5">
          <div ref={chart} className="scroll-x">
            <div
              className="relative grid"
              style={{
                gridTemplateColumns: `repeat(${seasons.length}, minmax(0, 1fr))`,
                minWidth: seasons.length * COLUMN,
              }}
              role="group"
              aria-label="Season"
            >
              <svg
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 w-full"
                height={CHART_HEIGHT}
                viewBox={`0 0 ${seasons.length} ${CHART_HEIGHT}`}
                preserveAspectRatio="none"
              >
                <line
                  x1={0}
                  x2={seasons.length}
                  y1={y(AVERAGE)}
                  y2={y(AVERAGE)}
                  stroke="rgb(255 255 255 / 0.22)"
                  strokeDasharray="4 5"
                  vectorEffect="non-scaling-stroke"
                />
                <polyline
                  points={oldestFirst.map((x, i) => `${i + 0.5},${y(x.grade)}`).join(" ")}
                  fill="none"
                  stroke="rgb(255 255 255 / 0.4)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {oldestFirst.map((x) => (
                <button
                  key={`${x.season}-${x.position}`}
                  type="button"
                  aria-pressed={x.i === picked}
                  aria-label={`${x.season} ${positionInfo(x.position).one}, grade ${Math.round(x.grade)}`}
                  onClick={() => setPicked(x.i)}
                  className={`relative rounded-2xl transition-colors ${x.i === picked ? "bg-white/10" : "hover:bg-white/5"}`}
                >
                  <span className="block" style={{ height: CHART_HEIGHT }}>
                    <span
                      className="grade absolute left-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-surface text-[16px] ring-2"
                      style={{
                        top: y(x.grade),
                        color: gradeHex(x.grade),
                        ["--tw-ring-color" as string]: gradeHex(x.grade),
                        opacity: x.ranked ? 1 : 0.55,
                      }}
                    >
                      {Math.round(x.grade)}
                    </span>
                  </span>
                  <span
                    className={`block pb-2.5 text-[14px] tabular-nums ${x.i === picked ? "font-semibold text-ink" : "text-soft"}`}
                  >
                    {x.season}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="mt-10 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]" aria-live="polite">
        <div>
          <h3 className="text-[18px] font-semibold">
            {s.season} season
            {s.throughWeek != null && (
              <span className="font-normal text-soft"> through week {s.throughWeek}</span>
            )}
          </h3>
          {!(latestShown && picked === 0) && (
            <>
              <Grade value={s.grade} className="mt-3 block text-[72px]" />
              <p className="mt-3 text-soft">
                {[s.team && nickname(s.team), s.gradeRank ? `${ordinal(s.gradeRank)} of ${s.field}` : "limited snaps"]
                  .filter(Boolean)
                  .join(", ")
                  .replace(/^l/, "L")}
              </p>
            </>
          )}
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            {[...info.box, ...info.more]
              .filter((b) => s.box[b.key] != null)
              .map((b) => (
                <div key={b.key} className={info.box.includes(b) ? "" : "advanced-only"}>
                  <dt className="text-[14px] text-soft">{b.label}</dt>
                  <dd className="text-[22px] font-semibold tabular-nums">{b.format(s.box[b.key]!)}</dd>
                </div>
              ))}
          </dl>
        </div>

        <div>
          <h3 className="flex justify-between border-b border-line pb-3 text-[18px] font-semibold">
            What&rsquo;s in his {s.season} grade
            <span className="text-[14px] font-normal text-soft">{info.many} he beats</span>
          </h3>
          <ul>
            {parts
              .filter(({ name }) => s.stats[name])
              .map(({ name, share }) => {
                const c = COMPONENTS[name];
                const v = s.stats[name];
                return (
                  <li
                    key={name}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2.5 border-b border-line py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-4 font-medium">
                        {c.label}
                        <span className="tabular-nums text-soft max-sm:hidden">{c.format(v.value)}</span>
                      </div>
                      <div className="advanced-only flex justify-between gap-4 text-[15px] text-soft">
                        <span>
                          {[c.short !== c.label && c.short, complete && `${Math.round(share * 100)}% of grade`]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                        {v.rank && <span className="shrink-0 max-sm:hidden">{`${ordinal(v.rank)} of ${v.of}`}</span>}
                      </div>
                    </div>
                    <span className="text-right tabular-nums text-soft sm:hidden">
                      <span className="block">{c.format(v.value)}</span>
                      {v.rank && <span className="advanced-only block text-[15px]">{`${ordinal(v.rank)} of ${v.of}`}</span>}
                    </span>
                    <div className="flex items-center gap-3 max-sm:col-span-2">
                      <span className="relative h-2 grow overflow-hidden rounded-full bg-raised">
                        <span
                          className="absolute inset-0 origin-left rounded-full transition-transform duration-500 ease-in-out motion-reduce:transition-none"
                          style={{
                            transform: `scaleX(${Math.max(v.beats, 1) / 100})`,
                            backgroundColor: gradeHex(v.grade),
                          }}
                        />
                      </span>
                      <span className="w-11 text-right text-[15px] font-medium tabular-nums">{v.beats}%</span>
                    </div>
                  </li>
                );
              })}
          </ul>
        </div>
      </div>

      {s.games.length > 0 && (
        <div className="advanced-only mt-14">
          <h3 className="mb-4 text-[18px] font-semibold">{s.season} game by game</h3>
          <DataTable
            label={`${s.season} game by game`}
            columns={["Week", "Opponent", ...GAME_COLUMNS[s.position]!].map((label, i) => ({ label, left: i === 1 }))}
            rows={s.games.map((g) => ({ key: g.week, cells: [g.week, g.opponent, ...g.cells] }))}
          />
        </div>
      )}
    </div>
  );
}
