import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SelectNav } from "@/components/SelectNav";
import { TeamTable } from "@/components/TeamTable";
import { getDefaultView, getThroughWeek } from "@/lib/data/seasons";
import { getTeamBoard, getTeamSeasons } from "@/lib/data/team";
import { getBreakdowns, getRates } from "@/lib/data/team-why";
import { teamsHref, type View } from "@/lib/paths";
import { progress } from "@/lib/season";

export async function teamsMetadata(view?: View): Promise<Metadata> {
  const standard = await getDefaultView();
  const shown = view ?? standard;
  const season = shown === "overall" ? undefined : shown;
  return {
    title: season ? `Teams, ${season}` : "Teams overall",
    description: season
      ? `All 32 NFL teams graded on offense, defense and special teams for ${season}.`
      : "All 32 NFL teams ranked by how good they are right now.",
    alternates: { canonical: teamsHref(shown === standard ? undefined : shown) },
  };
}

/** All 32 teams. Without a view it opens on the default one. */
export async function TeamsPage({ view }: { view?: View }) {
  const [seasons, standard] = await Promise.all([getTeamSeasons(), getDefaultView()]);
  const latest = seasons[0];
  const shown = view ?? standard;
  const by = shown === "overall" ? "rating" : "grade";
  const year = shown === "overall" ? latest : shown;
  if (!seasons.includes(year)) notFound();
  const [rows, week, why, rates] = await Promise.all([
    getTeamBoard(year),
    getThroughWeek(year),
    by === "rating" ? getBreakdowns(year) : undefined,
    getRates(year),
  ]);
  return (
    <main className="shell pt-6 sm:pt-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <h1 className="h1">Teams</h1>
        <div className="flex items-center gap-4">
          <span className="text-soft">{progress(week)}</span>
          <SelectNav
            label="Ranked by"
            value={teamsHref(shown)}
            options={[
              { value: teamsHref("overall"), label: "Overall" },
              ...seasons.map((y) => ({ value: teamsHref(y), label: String(y) })),
            ]}
          />
        </div>
      </div>
      <TeamTable key={`${year}-${by}`} rows={rows} season={year} latest={latest} why={why} rates={rates} />
    </main>
  );
}
