import type { PlayerSeason } from "@/lib/data/player";
import { gradeHex } from "@/lib/grade";
import { COMPONENTS, position as positionInfo } from "@/lib/positions";
import { shares } from "@/lib/scale";

import { DataTable, type TableRow } from "./DataTable";
import { Grade } from "./Grade";

/** Every season in numbers, for the advanced view. A player who changed position gets a table for each. */
export function SeasonTable({ seasons }: { seasons: PlayerSeason[] }) {
  const positions = [...new Set(seasons.map((s) => s.position))];
  return (
    <div className="advanced-only">
      {positions.map((key) => {
        const mine = seasons.filter((s) => s.position === key);
        const info = positionInfo(key);
        const has = (stat: string) => mine.some((s) => s.box[stat] != null);
        const box = [...info.more.slice(0, 1), ...info.box, ...info.more.slice(1)].filter((b) => has(b.key));
        const stats = shares(key).filter(({ name }) => mine.some((s) => s.stats[name]));
        const title = positions.length > 1 ? `Every season as a ${info.one}` : "Every season";
        const rows = mine.map(
          (s): TableRow => ({
            key: s.season,
            cells: [
              s.season,
              s.team ?? "–",
              <Grade key="grade" value={s.grade} className="text-[18px]" />,
              <Grade key="overall" value={s.rating} className="text-[18px]" />,
              ...box.map((b) => (s.box[b.key] == null ? "–" : b.format(s.box[b.key]!))),
              ...stats.map(({ name }) => {
                const v = s.stats[name];
                return v ? (
                  <span key={name} style={{ color: gradeHex(v.grade) }}>
                    {COMPONENTS[name].format(v.value)}
                  </span>
                ) : (
                  "–"
                );
              }),
            ],
          }),
        );
        return (
          <div key={key} className="mt-14">
            <h3 className="mb-4 text-[18px] font-semibold">{title}</h3>
            <DataTable
              label={title}
              columns={[
                { label: "Season" },
                { label: "Team", left: true },
                { label: "Grade" },
                { label: "Overall" },
                ...box.map((b) => ({ label: b.short ?? b.label })),
                ...stats.map(({ name }) => ({
                  label: COMPONENTS[name].short,
                  title: `${COMPONENTS[name].label}. ${COMPONENTS[name].about}`,
                })),
              ]}
              rows={rows}
            />
          </div>
        );
      })}
    </div>
  );
}
