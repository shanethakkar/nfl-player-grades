import type { Breakdown as Data } from "@/lib/data/team-why";
import { gradeHex } from "@/lib/grade";
import { lastName } from "@/lib/names";

/** Green for better than average, orange for worse. */
export const pointsHex = (points: number) => (points === 0 ? undefined : gradeHex(points > 0 ? 85 : 60));

export const signed = (points: number) =>
  `${points > 0 ? "+" : points < 0 ? "−" : ""}${Math.abs(points).toFixed(1)}`;

/** Why a team has its Overall, in points against an average team. */
export function Breakdown({ data }: { data: Data }) {
  const { points, change, largest } = data;
  const parts = [
    { label: change ? "Offense so far" : "Offense", points: data.offense },
    ...(change
      ? [
          {
            label: `${lastName(change.starter)} in for ${change.replaced.map(lastName).join(" and ")}`,
            points: change.points,
          },
        ]
      : []),
    { label: "Defense", points: data.defense },
    { label: "Special teams", points: data.specialTeams },
  ];
  const size = Math.abs(points).toFixed(1);
  return (
    <div>
      <h2 className="text-balance text-[22px] font-semibold leading-snug">
        {points === 0
          ? "Even with an average team"
          : `${size} ${size === "1.0" ? "point" : "points"} ${points > 0 ? "better" : "worse"} than an average team`}
      </h2>
      <ul className="mt-5 space-y-4">
        {parts.map((p) => {
          const width = `${(Math.abs(p.points) / largest) * 50}%`;
          return (
            <li
              key={p.label}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-2 sm:grid-cols-[180px_minmax(0,1fr)_60px]"
            >
              <span className="leading-snug">{p.label}</span>
              <span className="text-right text-[20px] font-semibold tabular-nums sm:order-3">{signed(p.points)}</span>
              <span aria-hidden className="relative block h-3 rounded-full bg-raised max-sm:col-span-2 sm:order-2">
                <span
                  className={`absolute inset-y-0 ${p.points < 0 ? "right-1/2 rounded-l-full" : "left-1/2 rounded-r-full"}`}
                  style={{ width, backgroundColor: pointsHex(p.points) }}
                />
                <span className="absolute inset-y-[-3px] left-1/2 w-px bg-white/35" />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
