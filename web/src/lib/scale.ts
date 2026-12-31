import { WEIGHTS } from "@/lib/weights";

/** Same curve as `pipeline/src/nfl_grades/grading/sigmoid.py`. */
export function zToGrade(z: number): number {
  return 40 + 60 / (1 + Math.exp(-(0.85 * z + 0.336)));
}

/** The other way round. */
export function gradeToZ(grade: number): number {
  return (Math.log((grade - 40) / (100 - grade)) - 0.336) / 0.85;
}

/** +1 when a higher value is better, -1 when lower is. */
export function direction(position: string, component: string): 1 | -1 {
  return (WEIGHTS[position]?.[component] ?? 1) < 0 ? -1 : 1;
}

/** Share of the grade each stat carries, largest first. */
export function shares(position: string): { name: string; share: number }[] {
  const weights = Object.entries(WEIGHTS[position] ?? {});
  const total = weights.reduce((t, [, w]) => t + Math.abs(w), 0);
  return weights
    .map(([name, w]) => ({ name, share: Math.abs(w) / total }))
    .sort((a, b) => b.share - a.share);
}
