import type { Route } from "next";
import Link from "next/link";

import type { Person } from "@/lib/data/people";
import type { PlayerSeason } from "@/lib/data/player";
import { AVERAGE, fmtGrade, gradeHex, SCALE_MAX } from "@/lib/grade";

import { Grade } from "./Grade";
import { Portrait } from "./Portrait";

const HEIGHT = 300;
/** Hardly anyone falls below 50, so the chart starts there and gives the range more room. */
const FLOOR = 50;
const y = (grade: number) => 24 + ((SCALE_MAX - Math.max(FLOOR, grade)) / (SCALE_MAX - FLOOR)) * (HEIGHT - 48);

/** One player's last four seasons beside the Overall they add up to. */
export function TwoGrades({ person, seasons }: { person: Person; seasons: PlayerSeason[] }) {
  const now = seasons[seasons.length - 1];
  const [low, high] = [now.low!, now.high!];
  const columns = seasons.length + 1;
  const x = (i: number) => ((i + 0.5) / columns) * 100;
  const terms = [
    { name: `${now.season} grade`, value: now.grade, text: "How he played this season." },
    { name: "Overall", value: now.rating, text: "How good he is, from up to four seasons. Recent and full seasons count most." },
  ];
  return (
    <div className="grid items-center gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div>
        <Link href={person.href as Route} className="inline-flex items-center gap-4 text-[20px] font-semibold">
          <Portrait portrait={person.portrait} team={person.team} logoSize={36} className="h-16 w-16 rounded-2xl" />
          <span className="underline decoration-white/30 underline-offset-4 hover:decoration-white">{person.name}</span>
        </Link>
        <ul className="mt-5">
          {terms.map((t) => (
            <li key={t.name} className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-4 border-t border-line py-4">
              <Grade value={t.value} className="row-span-2 text-[44px]" />
              <span className="text-[17px] font-semibold">{t.name}</span>
              <span className="leading-snug text-soft">{t.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <div
        role="img"
        aria-label={`${person.name}: ${seasons.map((s) => `${s.season}, ${fmtGrade(s.grade)}`).join("; ")}. Overall ${fmtGrade(now.rating)}, likely between ${fmtGrade(low)} and ${fmtGrade(high)}.`}
        className="rounded-3xl bg-surface p-3 sm:p-5"
      >
        <div className="relative" style={{ height: HEIGHT }}>
          <span className="absolute inset-y-0 right-0 rounded-2xl bg-white/[0.06]" style={{ width: `${100 / columns}%` }} />
          <span className="absolute inset-x-0 border-t border-dashed border-white/25" style={{ top: y(AVERAGE) }} />
          <span className="absolute left-1 text-[14px] leading-none text-soft" style={{ top: y(AVERAGE) + 8 }}>
            Average
          </span>
          <span
            className="absolute w-14 -translate-x-1/2 rounded-2xl opacity-30 sm:w-20"
            style={{ left: `${x(columns - 1)}%`, top: y(high), height: y(low) - y(high), backgroundColor: gradeHex(now.rating!) }}
          />
          {[high, low].map((v, i) => (
            <span
              key={i}
              className="absolute -translate-x-1/2 bg-[#222] px-1 text-[14px] leading-none tabular-nums text-soft"
              style={{ left: `${x(columns - 1)}%`, top: i === 0 ? y(v) - 20 : y(v) + 7 }}
            >
              {fmtGrade(v)}
            </span>
          ))}
          {[...seasons.map((s) => s.grade), now.rating!].map((g, i) => {
            const overall = i === columns - 1;
            return (
              <span
                key={i}
                className={`grade absolute grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[16px] ${overall ? "text-page" : "bg-surface ring-2"}`}
                style={{
                  left: `${x(i)}%`,
                  top: y(g),
                  color: overall ? undefined : gradeHex(g),
                  backgroundColor: overall ? gradeHex(g) : undefined,
                  ["--tw-ring-color" as string]: gradeHex(g),
                }}
              >
                {fmtGrade(g)}
              </span>
            );
          })}
        </div>
        <div className="mt-3 grid text-center text-[14px] tabular-nums text-soft" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {seasons.map((s) => (
            <span key={s.season}>{s.season}</span>
          ))}
          <span className="font-semibold text-ink">Overall</span>
        </div>
      </div>
    </div>
  );
}
