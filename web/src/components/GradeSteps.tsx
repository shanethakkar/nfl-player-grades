import type { ProBowlPlayer } from "@/lib/data/pro-bowl";
import { AVERAGE, BANDS } from "@/lib/grade";
import { COMPONENTS, termOf } from "@/lib/positions";
import { signed } from "@/lib/signed";

import { Grade } from "./Grade";

const ROW =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2.5 border-b border-line sm:grid-cols-[210px_minmax(0,1fr)_64px] sm:gap-x-8";
const GLIDE = "transition-[left,width,background-color] duration-300 ease-out motion-reduce:transition-none";

/** An average starter's 75, then what each stat adds or takes away, down to the grade. */
export function GradeSteps({ player }: { player: ProBowlPlayer }) {
  let at = AVERAGE;
  const steps = player.stats.map((s) => {
    const from = at;
    at += s.points;
    return { ...s, from: Math.min(from, at), to: Math.max(from, at) };
  });
  const low = Math.min(AVERAGE - 5, ...steps.map((s) => s.from - 1));
  const high = Math.max(AVERAGE + 5, ...steps.map((s) => s.to + 1));
  const x = (v: number) => `${((v - low) / (high - low)) * 100}%`;
  const mark = (v: number, color: string) => (
    <span className="relative h-9 max-sm:hidden" aria-hidden>
      <span className={`absolute inset-y-0 w-[3px] -translate-x-1/2 rounded-full ${GLIDE} ${color}`} style={{ left: x(v) }} />
    </span>
  );
  return (
    <ul className="border-t border-line">
      <li className={`${ROW} py-3.5`}>
        <span className="text-[17px] font-medium">Average starter</span>
        {mark(AVERAGE, "bg-dim")}
        <span className="text-right text-[18px] font-semibold tabular-nums">{AVERAGE}</span>
      </li>
      {steps.map((s) => {
        const c = COMPONENTS[s.name];
        return (
          <li key={s.name} className={`${ROW} py-3`}>
            <span className="leading-snug">
              <span className="block text-[17px] font-medium">{c.label}</span>
              <span className="block text-[15px] tabular-nums text-soft">
                {c.format(s.value)} {termOf(s.name)}
              </span>
            </span>
            <span aria-hidden className="relative block h-4 rounded bg-white/[0.04] max-sm:order-last max-sm:col-span-2 sm:h-8 sm:bg-transparent">
              <span
                className={`absolute inset-y-0 min-w-[3px] rounded ${GLIDE}`}
                style={{
                  left: x(s.from),
                  width: `${((s.to - s.from) / (high - low)) * 100}%`,
                  backgroundColor: s.points < 0 ? BANDS[BANDS.length - 1].hex : BANDS[0].hex,
                }}
              />
            </span>
            <span className="text-right text-[18px] font-semibold tabular-nums">{signed(s.points, 1)}</span>
          </li>
        );
      })}
      <li className={`${ROW} border-b-0 py-4`}>
        <span className="text-[17px] font-semibold">Grade</span>
        {mark(player.grade, "bg-ink")}
        <span className="text-right">
          <Grade value={player.grade} className="text-[44px]" />
        </span>
      </li>
    </ul>
  );
}
