import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/SelectNav";
import { TeamTable } from "@/components/TeamTable";
import { getThroughWeek } from "@/lib/data/seasons";
import { getTeamBoard, getTeamSeasons } from "@/lib/data/team";
import { getBreakdowns } from "@/lib/data/team-why";
import { teamsHref } from "@/lib/paths";
import { progress } from "@/lib/season";

export async function teamsMetadata(season?: number): Promise<Metadata> {
  const year = season ?? (await getTeamSeasons())[0];
  return {
    title: season ? `Teams, ${year}` : "Teams",
    description: season
      ? `All 32 NFL teams graded on offense, defense and special teams for ${year}.`
      : "All 32 NFL teams ranked by how good they are right now.",
    alternates: { canonical: teamsHref(season) },
  };
}

/** All 32 teams. Without a season it ranks by Overall; with one, by that season's grade. */
export async function TeamsPage({ season }: { season?: number }) {
  const seasons = await getTeamSeasons();
  const latest = seasons[0];
  const by = season === undefined ? "rating" : "grade";
  const year = season ?? latest;
  if (!seasons.includes(year)) notFound();
  const [rows, week, why] = await Promise.all([
    getTeamBoard(year),
    getThroughWeek(year),
    by === "rating" ? getBreakdowns(year) : undefined,
  ]);
  return (
    <main className="shell pt-6 sm:pt-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <h1 className="h1">Teams</h1>
        <div className="flex items-center gap-4">
          <span className="text-soft">{progress(week)}</span>
          <SelectNav
            label="Ranked by"
            value={teamsHref(season)}
            options={[
              { value: teamsHref(), label: "Overall" },
              ...seasons.map((y) => ({ value: teamsHref(y), label: String(y) })),
            ]}
          />
        </div>
      </div>
      <TeamTable key={`${year}-${by}`} rows={rows} season={year} latest={latest} why={why} />
    </main>
  );
}
