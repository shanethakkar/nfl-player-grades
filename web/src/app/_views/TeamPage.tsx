import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breakdown } from "@/components/Breakdown";
import { Field } from "@/components/Field";
import { Grade, RangeBar } from "@/components/Grade";
import { Roster } from "@/components/Roster";
import { SelectNav } from "@/components/SelectNav";
import { TeamLogo } from "@/components/TeamLogo";
import { record } from "@/lib/record";
import { getLineup } from "@/lib/data/lineup";
import { getDefaultView, getThroughWeek } from "@/lib/data/seasons";
import { getRoster, getTeamBoard, getTeams, getTeamSeasons, getUnits } from "@/lib/data/team";
import { getBreakdowns, getTeamStats, type TeamStat } from "@/lib/data/team-why";
import { ordinal } from "@/lib/grade";
import { boardHref, teamHref } from "@/lib/paths";
import { position } from "@/lib/positions";
import { progress } from "@/lib/season";

export async function teamMetadata(abbr: string, season?: number): Promise<Metadata> {
  const team = (await getTeams()).find((t) => t.abbr === abbr);
  if (!team) return {};
  return {
    title: season ? `${team.name}, ${season}` : team.name,
    description: `${team.name} grades, starting lineup and full roster with player grades.`,
  };
}

export async function TeamPage({ abbr, season }: { abbr: string; season?: number }) {
  const [teams, seasons] = await Promise.all([getTeams(), getTeamSeasons()]);
  const latest = seasons[0];
  const year = season ?? latest;
  const current = year === latest;
  const team = (await getTeamBoard(year)).find((t) => t.abbr === abbr);
  if (!team || !seasons.includes(year)) notFound();

  const [units, lineup, roster, week, board, view] = await Promise.all([
    getUnits(team.id, year),
    getLineup(team.id, year),
    getRoster(team.id, year),
    getThroughWeek(year),
    getTeamBoard(year),
    getDefaultView(),
  ]);
  const place = (key: "rating" | "grade" | "offense" | "defense" | "specialTeams") =>
    1 + board.filter((t) => (t[key] ?? 0) > (team[key] ?? 0)).length;
  const [breakdowns, stats] = await Promise.all([
    current ? getBreakdowns(year) : null,
    getTeamStats(team.id, year, board),
  ]);
  const why = breakdowns?.[team.id];
  // The big number is the one the lists open on.
  const byOverall = current && view === "overall";
  const phases = [
    { label: "Offense", grade: team.offense, rank: place("offense") },
    { label: "Defense", grade: team.defense, rank: place("defense") },
    ...(team.specialTeams == null
      ? []
      : [{ label: "Special teams", grade: team.specialTeams, rank: place("specialTeams") }]),
  ];
  const ranked = [...units].sort((a, b) => a.rank - b.rank || b.grade - a.grade);

  return (
    <main className="shell pt-4 sm:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-6">
        <div className="flex items-center gap-4 sm:gap-7">
          <TeamLogo abbr={team.abbr} size={92} />
          <div>
            <h1 className="h1">{team.name}</h1>
            <p className="mt-2 text-[18px] text-soft">
              {record(team)}, {team.conference} {team.division}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectNav
            label="Team"
            value={teamHref(abbr, year, latest)}
            options={teams.map((t) => ({ value: teamHref(t.abbr, year, latest), label: t.name }))}
          />
          <SelectNav
            label="Season"
            value={teamHref(abbr, year, latest)}
            options={seasons.map((y) => ({ value: teamHref(abbr, y, latest), label: String(y) }))}
          />
        </div>
      </div>

      <section className="mt-12 grid gap-x-14 gap-y-10 sm:mt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h2 className="text-[18px] font-semibold">
            {byOverall ? (
              "Overall"
            ) : (
              <>
                {year} grade
                {week != null && <span className="font-normal text-soft"> {progress(week).toLowerCase()}</span>}
              </>
            )}
          </h2>
          <div className="mt-2 flex items-end gap-5">
            <Grade value={team[byOverall ? "rating" : "grade"]} className="text-[104px] sm:text-[132px]" />
            <p className="pb-3 text-soft">
              <span className="block text-[24px] font-semibold leading-tight text-ink">
                {ordinal(place(byOverall ? "rating" : "grade"))}
              </span>
              of {board.length} teams
            </p>
          </div>
          {byOverall ? (
            <div className="mb-14 mt-5">
              <RangeBar rating={team.rating} low={team.low} high={team.high} thick />
            </div>
          ) : (
            <dl className="mt-8 flex max-w-[420px] justify-between gap-4 border-t border-line pt-5">
              {phases.map((p) => (
                <div key={p.label}>
                  <dt className="text-soft">{p.label}</dt>
                  <dd className="mt-1">
                    <Grade value={p.grade} className="text-[36px]" />
                    <span className="mt-1 block text-[14px] text-soft">{ordinal(p.rank)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {current && (
            <div className={`flex items-center gap-3 border-t border-line pt-4 ${byOverall ? "" : "mt-7"}`}>
              <h2 className="grow">
                <span className="font-semibold">{byOverall ? `${year} grade` : "Overall"}</span>
                {byOverall && <span className="text-soft"> {progress(week).toLowerCase()}</span>}
              </h2>
              <span className="text-[14px] text-soft">{ordinal(place(byOverall ? "grade" : "rating"))}</span>
              <Grade value={team[byOverall ? "grade" : "rating"]} className="text-[28px]" />
            </div>
          )}
        </div>

        <div className="space-y-12">
          {why && <Breakdown data={why} />}
          {stats.length > 0 && <StatTable stats={stats} />}
        </div>
      </section>

      {lineup && (
        <section className="mt-16 sm:mt-24">
          <h2 className="h2 mb-7">{year === latest ? "Starters" : `${year} starters`}</h2>
          <Field lineup={lineup} lineGrade={units.find((u) => u.position === "OL")?.grade ?? null} />
        </section>
      )}

      <section className="mt-16 sm:mt-24">
        <h2 className="h2 mb-7">Player grades by position</h2>
        <ul className="grid gap-x-10 border-t border-line sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-6 lg:grid-cols-3 lg:grid-rows-4">
          {ranked.map((u) => (
            <li key={u.position} className="border-b border-line">
              <Link
                href={boardHref(u.position, year)}
                className="row-link -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5"
              >
                <span className="grow">{u.position === "OL" ? "Offensive line" : position(u.position).many}</span>
                <span className="text-[14px] tabular-nums text-soft">{ordinal(u.rank)}</span>
                <Grade value={u.grade} className="w-9 text-right text-[22px]" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 sm:mt-24">
        <h2 className="h2 mb-7">Roster</h2>
        <Roster rows={roster} />
      </section>
    </main>
  );
}

function StatTable({ stats }: { stats: TeamStat[] }) {
  return (
    <table className="w-full border-collapse text-left">
      <thead className="text-[14px] text-soft">
        <tr className="border-b border-line">
          <th scope="col">
            <span className="sr-only">Stat</span>
          </th>
          {["Offense", "Defense"].map((side) => (
            <th key={side} scope="col" className="w-[30%] px-0 pb-2.5 font-medium">
              {side}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {stats.map((s) => (
          <tr key={s.label} className="border-b border-line">
            <th scope="row" className="py-3 pl-0 pr-3 font-normal">
              {s.label}
            </th>
            {[s.offense, s.defense].map((v, i) => (
              <td key={i} className="px-0 py-3 tabular-nums">
                <span className="inline-block min-w-12 text-[18px] font-semibold">{v.value}</span>{" "}
                <span className="text-[14px] text-soft">{ordinal(v.rank)}</span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
