"use client";

import Link from "next/link";
import { useState } from "react";

import type { ProBowlPlayer, Swap } from "@/lib/data/pro-bowl";
import { AVERAGE, stripPlace } from "@/lib/grade";
import { lastName } from "@/lib/names";
import { COMPONENTS, position, termOf } from "@/lib/positions";
import { nickname } from "@/lib/teams";

import { Grade } from "./Grade";
import { Portrait } from "./Portrait";

/** The grades' picks against the Pro Bowl's, one pair at a time. */
export function ProBowlSwaps({ swaps }: { swaps: Swap[] }) {
  const [at, setAt] = useState(0);
  const { into, out } = swaps[at];
  return (
    <div className="mt-7 grid gap-x-14 gap-y-8 lg:grid-cols-[360px_minmax(0,1fr)]">
      <ul className="scroll-x -mx-4 flex gap-2 px-4 py-1 lg:mx-0 lg:block lg:space-y-1 lg:p-0">
        {swaps.map((s, i) => (
          <li key={s.into.id} className="shrink-0">
            <button
              type="button"
              aria-pressed={i === at}
              onClick={() => setAt(i)}
              className={`flex w-full items-center gap-3.5 rounded-2xl p-2.5 pr-4 text-left transition-colors ${i === at ? "bg-raised" : "max-lg:bg-surface hover:bg-surface"}`}
            >
              <span aria-hidden className="flex shrink-0">
                <Portrait portrait={s.into.portrait} team={s.into.team} className="relative z-10 h-12 w-12 rounded-xl ring-2 ring-brand" />
                <Portrait portrait={s.out.portrait} team={s.out.team} className="-ml-2 mt-3 h-9 w-9 rounded-lg" />
              </span>
              <span className="min-w-0 grow whitespace-nowrap leading-snug">
                <span className="block font-medium">
                  {lastName(s.into.name)} <span className="font-normal text-soft">for</span> {lastName(s.out.name)}
                </span>
                <span className="block text-[14px] text-soft">
                  {s.conference} {position(s.position).one}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div aria-live="polite" className="min-w-0">
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <Side player={into} label="Snub" ring="ring-brand" />
          <Side player={out} label="Pro Bowler" ring="ring-ink" />
        </div>
        <div aria-hidden className="mt-7 sm:ml-[210px] sm:mr-[152px]">
          <span className="block w-fit -translate-x-1/2 text-[14px] text-soft" style={{ marginLeft: `${stripPlace(AVERAGE)}%` }}>
            Average
          </span>
        </div>
        <ul className="mt-2 border-t border-line">
          {into.stats.map((s) => {
            const theirs = out.stats.find((o) => o.name === s.name);
            const c = COMPONENTS[s.name];
            return (
              <li
                key={s.name}
                className="grid grid-cols-[minmax(0,1fr)_60px_60px] items-center gap-x-3 gap-y-2 border-b border-line py-3 sm:grid-cols-[186px_minmax(0,1fr)_60px_60px] sm:gap-x-4"
              >
                <span className="leading-snug">
                  <span className="block text-[17px] font-medium">{c.label}</span>
                  <span className="block text-[14px] text-soft first-letter:uppercase">{termOf(s.name)}</span>
                </span>
                <Pair into={into} out={out} mine={s.grade} theirs={theirs?.grade ?? null} />
                <Value better={!theirs || s.grade >= theirs.grade} name={into.name}>
                  {c.format(s.value)}
                </Value>
                <Value better={!!theirs && theirs.grade > s.grade} name={out.name}>
                  {theirs ? c.format(theirs.value) : "–"}
                </Value>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Side({ player: p, label, ring }: { player: ProBowlPlayer; label: string; ring: string }) {
  return (
    <Link href={p.href as never} className="flex items-center gap-4 rounded-2xl bg-surface p-3 transition-colors hover:bg-raised max-sm:flex-col max-sm:items-start sm:p-4">
      <span className="flex w-full items-center justify-between sm:w-auto">
        <Portrait portrait={p.portrait} team={p.team} logoSize={40} className={`h-16 w-16 rounded-2xl ring-2 sm:h-20 sm:w-20 ${ring}`} />
        <Grade value={p.grade} className="text-[40px] sm:hidden" />
      </span>
      <span className="min-w-0 grow">
        <span className="block text-[17px] font-semibold leading-tight">{p.name}</span>
        <span className="mt-1 block text-[14px] text-soft">
          {p.team && `${nickname(p.team)}, `}
          {label}
        </span>
      </span>
      <Grade value={p.grade} className="text-[48px] max-sm:hidden" />
    </Link>
  );
}

/** Both players' faces on one stat, worst to best. */
function Pair({ into, out, mine, theirs }: { into: ProBowlPlayer; out: ProBowlPlayer; mine: number; theirs: number | null }) {
  const [a, b] = [stripPlace(mine), stripPlace(theirs ?? mine)];
  const face = (p: ProBowlPlayer, left: number, ring: string, front: boolean) => (
    <span
      className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-300 ease-out motion-reduce:transition-none ${front ? "z-10" : ""}`}
      style={{ left: `${left}%` }}
    >
      <Portrait portrait={p.portrait} team={p.team} className={`h-8 w-8 rounded-[9px] ring-2 ${ring}`} />
    </span>
  );
  return (
    <span aria-hidden className="relative mx-4 block h-11 max-sm:order-last max-sm:col-span-3">
      <span className="absolute inset-y-0 border-l border-dashed border-white/25" style={{ left: `${stripPlace(AVERAGE)}%` }} />
      <span className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
      <span
        className="absolute top-1/2 h-[3px] -translate-y-1/2 bg-white/45 transition-[left,width] duration-300 ease-out motion-reduce:transition-none"
        style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(a - b)}%` }}
      />
      {theirs !== null && face(out, b, "ring-ink", b > a)}
      {face(into, a, "ring-brand", a >= b)}
    </span>
  );
}

function Value({ better, name, children }: { better: boolean; name: string; children: React.ReactNode }) {
  return (
    <span className={`text-right text-[17px] tabular-nums ${better ? "font-semibold" : "text-soft"}`}>
      <span className="sr-only">{name}: </span>
      {children}
    </span>
  );
}
