import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Board } from "@/components/Board";
import { PositionTabs } from "@/components/PositionTabs";
import { SelectNav } from "@/components/SelectNav";
import { getBoard } from "@/lib/data/board";
import { getTopPlayers } from "@/lib/data/home";
import { getBoards, getSeasons, getThroughWeek } from "@/lib/data/seasons";
import { boardHref } from "@/lib/paths";
import { findPosition } from "@/lib/positions";
import { progress } from "@/lib/season";

const TOP = 100;

export async function boardMetadata(key: string | null, season?: number): Promise<Metadata> {
  const what = key ? findPosition(key)?.many : `Top ${TOP} players`;
  if (!what) return {};
  const [latest] = await getSeasons();
  const position = key ? findPosition(key)!.key : null;
  const year = season ?? (position === "OL" ? latest : undefined);
  return {
    title: year ? `${what}, ${year}` : what,
    description: year
      ? `${what} ranked by how they played in the ${year} NFL season.`
      : `${what} ranked by how good they are right now.`,
    alternates: { canonical: boardHref(position, year) },
  };
}

/**
 * A leaderboard page: one position, or the top players at every position.
 * Without a season it ranks by Overall; with one, by that season's grade.
 */
export async function BoardPage({ positionKey, season }: { positionKey: string | null; season?: number }) {
  const info = positionKey === null ? null : findPosition(positionKey);
  if (info === undefined) notFound();

  const [seasons, boards] = await Promise.all([getSeasons(), getBoards()]);
  const latest = seasons[0];
  const year = season ?? latest;
  if (!seasons.includes(year)) notFound();

  const key = info?.key ?? null;
  // Offensive lines are graded a season at a time, so they have no Overall.
  const overall = season === undefined && key !== "OL";
  const by = overall ? "rating" : "grade";
  const available = boards.filter((b) => b.season === year).map((b) => b.position);
  if (key && !available.includes(key)) notFound();

  const [rows, week] = await Promise.all([
    key ? getBoard(year, key, by) : getTopPlayers(year, TOP, by),
    getThroughWeek(year),
  ]);
  const years = key ? boards.filter((b) => b.position === key).map((b) => b.season) : seasons;

  return (
    <main className="shell pt-6 sm:pt-10">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <h1 className="h1">{info?.many ?? `Top ${TOP} players`}</h1>
        <div className="flex items-center gap-4">
          <span className="text-soft">{progress(week)}</span>
          <SelectNav
            label="Ranked by"
            value={boardHref(key, overall ? null : year)}
            options={[
              ...(key === "OL" ? [] : [{ value: boardHref(key), label: "Overall" }]),
              ...years.map((y) => ({ value: boardHref(key, y), label: String(y) })),
            ]}
          />
        </div>
      </div>

      <div className="mb-6 mt-7 sm:mb-8 sm:mt-9">
        <PositionTabs current={key} season={season} available={available} />
      </div>
      <Board key={`${key}-${year}-${by}`} rows={rows} position={key} season={year} by={by} />
    </main>
  );
}
