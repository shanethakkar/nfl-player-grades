import type { Route } from "next";
import Link from "next/link";

import type { Example } from "@/lib/data/how";
import { AVERAGE, BANDS, gradeHex } from "@/lib/grade";

import { Grade } from "./Grade";
import { Portrait } from "./Portrait";

const FROM = 45;
const TO = 100;
const place = (grade: number) => ((grade + 0.5 - FROM) / (TO + 1 - FROM)) * 100;

/** Every ranked player as one mark on the grade scale, then what each colour means. */
export function GradeSpread({
  counts,
  examples,
  label,
}: {
  counts: Record<number, number>;
  examples: (Example | null)[];
  label: string;
}) {
  const grades = Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i);
  const most = Math.max(...Object.values(counts));
  return (
    <div>
      <div role="img" aria-label={label} className="relative [--mark:6px] sm:[--mark:9px]">
        <div className="flex items-end" style={{ height: `calc(var(--mark) * ${most + 5})` }}>
          {grades.map((g) => (
            <span
              key={g}
              className="mr-px flex-1 sm:mr-[3px]"
              style={{
                height: `calc(var(--mark) * ${counts[g] ?? 0})`,
                background: `repeating-linear-gradient(to top, ${gradeHex(g)} 0 calc(var(--mark) - 2px), transparent 0 var(--mark))`,
              }}
            />
          ))}
        </div>
        <span
          className="absolute bottom-7 top-0 border-l border-dashed border-white/40 pl-2 text-[15px] leading-none"
          style={{ left: `${place(AVERAGE)}%` }}
        >
          Average starter, {AVERAGE}
        </span>
        <div className="relative mt-2 h-5 border-t border-line text-[14px] tabular-nums text-soft">
          {[50, 60, 70, 80, 90, 100].map((g) => (
            <span key={g} className="absolute top-1.5 -translate-x-1/2" style={{ left: `${place(g)}%` }}>
              {g}
            </span>
          ))}
        </div>
      </div>
      <ul className="mt-10 grid sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3 lg:gap-x-12">
        {BANDS.map((b, i) => {
          const who = examples[i];
          return (
            <li key={b.min} className="flex items-center gap-4 border-b border-line py-3">
              <span className="grade w-[82px] shrink-0 whitespace-nowrap text-[20px]" style={{ color: b.hex }}>
                {i === 0
                  ? `${b.min}+`
                  : i === BANDS.length - 1
                    ? `Under ${BANDS[i - 1].min}`
                    : `${b.min}–${BANDS[i - 1].min - 1}`}
              </span>
              <span className="min-w-0 grow leading-snug">
                {b.label}
                {who?.href && (
                  <Link href={who.href as Route} className="block w-fit text-[15px] text-soft hover:text-ink">
                    {who.name}
                  </Link>
                )}
              </span>
              {who && (
                <span className="flex shrink-0 items-center gap-2.5">
                  <Portrait portrait={who.portrait} team={who.team} className="h-12 w-12 rounded-xl" />
                  <Grade value={who.grade} className="w-7 text-right text-[18px]" />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
