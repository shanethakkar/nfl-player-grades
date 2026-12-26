import { AVERAGE, gradeHex, SCALE_MAX } from "@/lib/grade";

/** Almost everyone is above 45, so strips start there. */
const FLOOR = 45;

/** Where a grade falls along a strip, as a percentage. */
export const stripPlace = (grade: number) => ((Math.max(FLOOR, grade) - FLOOR) / (SCALE_MAX - FLOOR)) * 100;

/** A mark for everyone at the position and a dot for one of them. The more a stat counts, the taller the marks. */
export function Strip({
  field,
  mine,
  weight = 1,
  className = "",
}: {
  /** Everyone's result on the grade scale. */
  field: number[];
  mine: number | null;
  /** From 0 to 1, against the stat that counts most. */
  weight?: number;
  className?: string;
}) {
  const height = 8 + 34 * weight;
  return (
    <span aria-hidden className={`relative block h-11 ${className}`}>
      <span
        className="absolute inset-y-0 border-l border-dashed border-white/25"
        style={{ left: `${stripPlace(AVERAGE)}%` }}
      />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 44" preserveAspectRatio="none">
        <path
          d={field.map((g) => `M${stripPlace(g).toFixed(1)} ${22 - height / 2}v${height}`).join("")}
          stroke="rgb(255 255 255 / 0.34)"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {mine != null && (
        <span
          className="absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-[3px] ring-page transition-[left,background-color] duration-300 ease-out motion-reduce:transition-none"
          style={{ left: `${stripPlace(mine)}%`, backgroundColor: gradeHex(mine) }}
        />
      )}
    </span>
  );
}
