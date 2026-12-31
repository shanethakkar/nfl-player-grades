"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useLayoutEffect, useState } from "react";

import type { ProBowlPlayer, ProBowlPosition } from "@/lib/data/pro-bowl";
import { ordinal } from "@/lib/grade";
import { position } from "@/lib/positions";
import { nickname } from "@/lib/teams";
import { readUrl, writeUrl } from "@/lib/url-state";

import { Grade } from "./Grade";
import { MatchDots } from "./MatchDots";
import { Portrait } from "./Portrait";

const GROUPS = [
  { key: "gradesOnly", label: "Grades only" },
  { key: "both", label: "Both" },
  { key: "proBowlOnly", label: "Pro Bowl only" },
] as const;

/** Every position's picks beside the grades' own, for the league or one team. */
export function ProBowlPicks({ positions }: { positions: ProBowlPosition[] }) {
  const [team, setTeam] = useState<string | null>(null);
  const teams = [
    ...new Set(positions.flatMap((p) => GROUPS.flatMap((g) => p[g.key].map((x) => x.team)))),
  ]
    .filter((t): t is string => t !== null)
    .sort((a, b) => nickname(a).localeCompare(nickname(b)));
  useLayoutEffect(() => {
    const asked = readUrl().get("team")?.toUpperCase();
    if (asked && positions.some((p) => GROUPS.some((g) => p[g.key].some((x) => x.team === asked)))) setTeam(asked);
  }, [positions]);
  const pick = (value: string | null) => {
    setTeam(value);
    writeUrl({ team: value });
  };
  const mine = (p: ProBowlPlayer) => team === null || p.team === team;
  const shown = positions.filter((p) => GROUPS.some((g) => p[g.key].some(mine)));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="h2">Every pick</h2>
        <span className="relative inline-flex">
          <select
            aria-label="Team"
            value={team ?? ""}
            onChange={(e) => pick(e.target.value || null)}
            className="control cursor-pointer appearance-none pr-11"
          >
            <option value="">All teams</option>
            {teams.map((t) => (
              <option key={t} value={t}>
                {nickname(t)}
              </option>
            ))}
          </select>
          <ChevronDown
            size={18}
            aria-hidden
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-soft"
          />
        </span>
      </div>
      <div className="mt-8 space-y-14 sm:space-y-16">
        {shown.map((p) => (
          <section key={p.position} id={p.position.toLowerCase()} className="scroll-mt-6">
            <h3 className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line pb-4 text-[20px] font-semibold">
              {position(p.position).many}
              {team === null && <MatchDots match={p.both.length} spots={p.spots} />}
            </h3>
            <div className="mt-5 grid gap-x-10 gap-y-7 lg:grid-cols-3">
              {GROUPS.map(({ key, label }) => {
                const players = p[key].filter(mine);
                // An empty column keeps its place beside the others, but not on phones.
                return (
                  <div key={key} className={players.length === 0 ? "max-lg:hidden" : ""}>
                    <h4 className="text-[15px] text-soft">{label}</h4>
                    {players.length > 0 ? (
                      <ul className="mt-2">
                        {players.map((x) => (
                          <li key={x.id}>
                            <Row player={x} />
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-4 text-soft">None</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

function detail(p: ProBowlPlayer): string {
  if (p.gradedAt) return `graded at ${position(p.gradedAt).tab}`;
  if (p.place !== null) return `${ordinal(p.place)} in ${p.conference}`;
  return p.grade === null ? "no grade" : "too few snaps to rank";
}

function Row({ player: p }: { player: ProBowlPlayer }) {
  const inside = (
    <>
      <Portrait portrait={p.portrait} team={p.team} className="h-12 w-12 rounded-xl" logoSize={28} />
      <span className="min-w-0 grow">
        <span className="block truncate font-medium">{p.name}</span>
        <span className="block truncate text-[14px] leading-tight text-soft">
          {p.team && `${nickname(p.team)}, `}
          {detail(p)}
        </span>
      </span>
      <Grade value={p.grade} className="text-[24px]" />
    </>
  );
  const className = "-mx-3 flex items-center gap-3 rounded-2xl px-3 py-2";
  return p.href ? (
    <Link href={p.href as never} className={`row-link ${className}`}>
      {inside}
    </Link>
  ) : (
    <span className={className}>{inside}</span>
  );
}
