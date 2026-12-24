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
  const year = season ?? (await getSeasons())[0];
  return {
    title: `${what}, ${year}`,
    description: `${what} rated and ranked for the ${year} NFL season.`,
    alternates: {
      canonical: boardHref(key ? findPosition(key)!.key : null, season, (await getSeasons())[0]),
    },
  };
}

/** A leaderboard page: one position, or the top players at every position. */
export async function BoardPage({ positionKey, season }: { positionKey: string | null; season?: number }) {
  const info = positionKey === null ? null : findPosition(positionKey);
  if (info === undefined) notFound();

  const [seasons, boards] = await Promise.all([getSeasons(), getBoards()]);
  const latest = seasons[0];
  const year = season ?? latest;
  if (!seasons.includes(year)) notFound();

  const key = info?.key ?? null;
  const available = boards.filter((b) => b.season === year).map((b) => b.position);
  if (key && !available.includes(key)) notFound();

  const [rows, week] = await Promise.all([
    key ? getBoard(year, key) : getTopPlayers(year, TOP),
    getThroughWeek(year),
  ]);
  const years = key ? boards.filter((b) => b.position === key).map((b) => b.season) : seasons;

  return (
    <main className="shell pt-6 sm:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="h1">{info?.many ?? `Top ${TOP} players`}</h1>
          <p className="mt-3 max-w-[72ch] text-soft [text-wrap:pretty]">
            {key === "OL"
              ? "Lines are graded as a unit, because no public data separates the five blockers."
              : key
                ? `Rating is how good he is, using up to four seasons. The ${year} grade is this season alone.`
                : "Each rating compares a player with others at his own position."}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-soft">{progress(week)}</span>
          <SelectNav
            label="Season"
            value={boardHref(key, year, latest)}
            options={years.map((y) => ({ value: boardHref(key, y, latest), label: String(y) }))}
          />
        </div>
      </div>

      <div className="mb-6 mt-7 sm:mb-8 sm:mt-9">
        <PositionTabs current={key} season={year} latest={latest} available={available} />
      </div>
      <Board key={`${key}-${year}`} rows={rows} position={key} season={year} />
    </main>
  );
}
