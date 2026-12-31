/** The grade scale: an average starter is 75, the best in the league mid-90s. */

export const SCALE_MIN = 40;
export const SCALE_MAX = 100;
export const AVERAGE = 75;

/** Colour bands, best first. `label` is how the band reads in words. */
export const BANDS = [
  { min: 90, hex: "#34d399", label: "Among the best" },
  { min: 80, hex: "#4ade80", label: "Clearly above average" },
  { min: 72, hex: "#a3e635", label: "Average starter" },
  { min: 65, hex: "#facc15", label: "Below-average starter" },
  { min: 57, hex: "#fb923c", label: "Struggling starter" },
  { min: 0, hex: "#f87171", label: "Well below a starter" },
] as const;

export function gradeHex(grade: number): string {
  // Bands apply to the number as shown, so an 89.6 reads "90" in the 90 colour.
  const shown = Math.round(grade);
  return (BANDS.find((b) => shown >= b.min) ?? BANDS[BANDS.length - 1]).hex;
}

/** Position on the 40-100 axis, as a percentage. */
export function scalePercent(grade: number): number {
  const p = ((grade - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;
  return Math.max(0, Math.min(100, p));
}

/** Position on a stat strip, as a percentage. Almost everyone is above 45, so strips start there. */
export function stripPlace(grade: number): number {
  return ((Math.max(45, grade) - 45) / (SCALE_MAX - 45)) * 100;
}

export function fmtGrade(grade: number | null | undefined): string {
  return grade == null ? "–" : String(Math.round(grade));
}

export function ordinal(n: number): string {
  const r = n % 100;
  if (r >= 11 && r <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
