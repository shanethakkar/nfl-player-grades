import { AVERAGE, fmtGrade, gradeHex, scalePercent } from "@/lib/grade";

/** A grade or rating in its colour. Size comes from the caller. */
export function Grade({ value, className = "" }: { value: number | null; className?: string }) {
  if (value == null) return <span className={`grade text-dim ${className}`}>–</span>;
  return (
    <span className={`grade ${className}`} style={{ color: gradeHex(value) }}>
      {fmtGrade(value)}
    </span>
  );
}

/** The likely range of a rating on the 40-100 scale, with the average starter marked. */
export function RangeBar({
  rating,
  low,
  high,
  thick = false,
}: {
  rating: number;
  low: number;
  high: number;
  thick?: boolean;
}) {
  const color = gradeHex(rating);
  const left = scalePercent(low);
  return (
    <span
      role="img"
      aria-label={`Likely between ${fmtGrade(low)} and ${fmtGrade(high)}`}
      className={`relative block w-full rounded-full bg-raised ${thick ? "h-3" : "h-1.5"}`}
    >
      <span
        className="absolute inset-y-0 rounded-full"
        style={{ left: `${left}%`, width: `${scalePercent(high) - left}%`, backgroundColor: color, opacity: 0.38 }}
      />
      <span
        className="absolute inset-y-[-3px] w-px bg-white/35"
        style={{ left: `${scalePercent(AVERAGE)}%` }}
      />
      {thick && (
        <span
          className="absolute top-full mt-3 -translate-x-1/2 text-[14px] leading-none text-soft"
          style={{ left: `${scalePercent(AVERAGE)}%` }}
        >
          Average
        </span>
      )}
      <span
        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-page ${thick ? "h-5 w-5" : "h-3 w-3"}`}
        style={{ left: `${scalePercent(rating)}%`, backgroundColor: color }}
      />
    </span>
  );
}
