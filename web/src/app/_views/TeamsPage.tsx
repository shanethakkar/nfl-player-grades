import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/SelectNav";
import { TeamTable } from "@/components/TeamTable";
import { getThroughWeek } from "@/lib/data/seasons";
import { getTeamBoard, getTeamSeasons } from "@/lib/data/team";
import { teamsHref } from "@/lib/paths";
import { progress } from "@/lib/season";

export async function teamsMetadata(season?: number): Promise<Metadata> {
  const year = season ?? (await getTeamSeasons())[0];
  return {
    title: `Teams, ${year}`,
    description: `All 32 NFL teams graded on offense, defense and kicking for ${year}.`,
  };
}

export async function TeamsPage({ season }: { season?: number }) {
  const seasons = await getTeamSeasons();
  const latest = seasons[0];
  const year = season ?? latest;
  if (!seasons.includes(year)) notFound();
  const [rows, week] = await Promise.all([getTeamBoard(year), getThroughWeek(year)]);
  return (
    <main className="shell pt-6 sm:pt-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="h1">Teams</h1>
          <p className="mt-3 max-w-[62ch] text-soft">
            Built from how each team&rsquo;s players graded in {year}, weighted by who played most.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-soft">{progress(week)}</span>
          <SelectNav
            label="Season"
            value={teamsHref(year, latest)}
            options={seasons.map((y) => ({ value: teamsHref(y, latest), label: String(y) }))}
          />
        </div>
      </div>
      <TeamTable key={year} rows={rows} season={year} latest={latest} />
    </main>
  );
}
