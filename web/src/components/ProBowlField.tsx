"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, useState } from "react";

import type { ProBowlPlayer, ProBowlPosition } from "@/lib/data/pro-bowl";
import { fmtGrade, ordinal } from "@/lib/grade";
import { position as positionInfo } from "@/lib/positions";
import { nickname } from "@/lib/teams";
import { readUrl, writeUrl } from "@/lib/url-state";

import { Grade } from "./Grade";
import { GradeSteps } from "./GradeSteps";
import { Portrait } from "./Portrait";

const FIRST = "RB";
const FROM = 48;
const TO = 100;

type Placed = ProBowlPlayer & { style: React.CSSProperties };

/** Where each face goes, best first in the list and worst at the bottom of a column. */
function stack(players: ProBowlPlayer[]) {
  const columns = (width: number) => {
    const filled = new Map<number, number>();
    const at = new Map<number, { col: number; row: number }>();
    for (const p of players.toReversed()) {
      const col = Math.floor((Math.min(TO - 0.1, Math.max(FROM, p.grade)) - FROM) / width);
      const row = filled.get(col) ?? 0;
      filled.set(col, row + 1);
      at.set(p.id, { col, row });
    }
    return { at, rows: Math.max(...filled.values()) };
  };
  const wide = columns(2);
  const narrow = columns(4);
  return {
    placed: players.map((p): Placed => {
      const [w, n] = [wide.at.get(p.id)!, narrow.at.get(p.id)!];
      return { ...p, style: { "--c2": w.col, "--r2": w.row, "--c4": n.col, "--r4": n.row } as React.CSSProperties };
    }),
    rows: { "--r2": wide.rows, "--r4": narrow.rows } as React.CSSProperties,
  };
}

const best = (p: ProBowlPosition) => p.players.find((x) => x.status === "snub") ?? p.players[0];
const slugOf = (p: ProBowlPlayer) => p.href?.split("/").pop() ?? "";
const STATUS = { pick: "Pro Bowler", snub: "Snub" } as const;

/** Everyone at a position as a face on the grade scale. Picking one shows how his grade was built. */
export function ProBowlField({ positions }: { positions: ProBowlPosition[] }) {
  const [key, setKey] = useState(FIRST);
  const here = positions.find((p) => p.position === key)!;
  const [chosen, setChosen] = useState<number | null>(null);
  const [pointed, setPointed] = useState<number | null>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const faces = useRef<HTMLDivElement>(null);
  const { placed, rows } = useMemo(() => stack(here.players), [here]);
  const player = here.players.find((p) => p.id === chosen) ?? best(here);
  const tagged = placed.find((p) => p.id === pointed) ?? placed.find((p) => p.id === player.id)!;
  const info = positionInfo(key);

  useLayoutEffect(() => {
    const url = readUrl();
    const to = positions.find((p) => p.position.toLowerCase() === url.get("pos")?.toLowerCase());
    if (to) {
      setKey(to.position);
      const row = tabs.current!;
      const tab = row.querySelector<HTMLElement>(`[data-key="${to.position}"]`)!;
      row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.clientWidth) / 2;
    }
    const at = to ?? positions.find((p) => p.position === FIRST)!;
    const who = at.players.find((p) => slugOf(p) === url.get("player"));
    if (who) setChosen(who.id);
  }, [positions]);

  const choose = (p: ProBowlPlayer) => {
    setChosen(p.id);
    writeUrl({ player: p.id === best(here).id ? null : slugOf(p) });
  };
  const move = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: -1, ArrowUp: -1, ArrowLeft: 1, ArrowDown: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = here.players[here.players.findIndex((p) => p.id === player.id) + step];
    if (!next) return;
    choose(next);
    setPointed(null);
    faces.current!.querySelector<HTMLElement>(`[data-id="${next.id}"]`)!.focus();
  };

  return (
    <>
      <div className="flex flex-col gap-x-8 gap-y-5 xl:flex-row xl:items-center xl:justify-between">
        <div
          ref={tabs}
          role="group"
          aria-label="Position"
          className="scroll-x relative -mx-4 flex gap-1.5 px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {positions.map(({ position }) => (
            <button
              key={position}
              type="button"
              data-key={position}
              aria-label={`${positionInfo(position).tab}, ${positionInfo(position).many}`}
              aria-pressed={position === key}
              onClick={() => {
                setKey(position);
                setChosen(null);
                setPointed(null);
                writeUrl({ pos: position === FIRST ? null : position.toLowerCase(), player: null });
              }}
              className="control min-w-11 shrink-0 px-4"
            >
              {positionInfo(position).tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] text-soft">
          <span className="flex items-center gap-2.5">
            <span aria-hidden className="h-4 w-4 rounded-[5px] border-2 border-ink" />
            Pro Bowler
          </span>
          <span className="flex items-center gap-2.5">
            <span aria-hidden className="h-4 w-4 rounded-[5px] border-2 border-brand" />
            Snub
          </span>
          <span className="tabular-nums max-xl:sm:ml-auto">
            The grades agree with {here.match} of {here.spots} picks
          </span>
        </div>
      </div>

      <div className="faces mt-2 max-sm:mx-auto max-sm:max-w-[430px]">
        <div
          ref={faces}
          role="listbox"
          aria-label={`${info.many}, best first`}
          aria-orientation="horizontal"
          onKeyDown={move}
          onPointerLeave={() => setPointed(null)}
          className="faces-plot relative mt-14 border-b border-white/30"
          style={rows}
        >
          {placed.map((p) => (
            <button
              key={p.id}
              type="button"
              role="option"
              data-id={p.id}
              aria-selected={p.id === player.id}
              aria-label={`${p.name}, ${fmtGrade(p.grade)}${p.status ? `, ${STATUS[p.status]}` : ""}`}
              tabIndex={p.id === player.id ? 0 : -1}
              onClick={() => choose(p)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setPointed(p.id)}
              className={`face-at face-in absolute h-[--h] w-[--w] p-px ${p.id === player.id ? "z-20" : p.status ? "z-10" : ""} hover:z-30`}
              style={p.style}
            >
              <Portrait
                portrait={p.portrait}
                team={p.team}
                eager
                logoSize={22}
                className={`h-full w-full rounded-[clamp(5px,calc(var(--w)*0.2),9px)] transition-[filter,transform] duration-150 ${
                  p.status === "pick"
                    ? "ring-2 ring-ink"
                    : p.status === "snub"
                      ? "ring-2 ring-brand"
                      : p.id === tagged.id
                        ? ""
                        : "brightness-[0.62]"
                } ${p.id === tagged.id ? "scale-[1.22]" : ""}`}
              />
            </button>
          ))}
          {/* The name sits above every column, with a line down to the face. */}
          <span aria-hidden className="face-at pointer-events-none absolute w-[--w]" style={{ ...tagged.style, top: -14 }}>
            <span className="absolute inset-y-0 left-1/2 w-px bg-white/40" />
          </span>
          <span
            aria-hidden
            className="face-at pointer-events-none absolute ml-[calc(var(--w)/2)] flex items-center gap-2.5 whitespace-nowrap rounded-xl bg-raised px-3 py-1.5 font-medium"
            style={{ ...tagged.style, bottom: "calc(100% + 12px)", translate: "calc(var(--col) / (var(--cols) - 1) * -100%) 0" }}
          >
            {tagged.name}
            <Grade value={tagged.grade} className="text-[20px]" />
          </span>
        </div>
        <div aria-hidden className="relative h-7 text-[14px] tabular-nums text-soft">
          {[50, 60, 70, 80, 90].map((g) => (
            <span key={g} className="absolute top-2 -translate-x-1/2" style={{ left: `${((g - FROM) / (TO - FROM)) * 100}%` }}>
              {g}
            </span>
          ))}
          <span className="absolute right-0 top-2">Grade</span>
        </div>
      </div>
      {here.elsewhere.length > 0 && (
        <p className="mt-4 text-[15px] text-soft">
          Not shown:{" "}
          {here.elsewhere
            .map((p) => `${p.name} (${p.gradedAt ? `graded at ${positionInfo(p.gradedAt).tab}` : "too few snaps"})`)
            .join(", ")}
        </p>
      )}

      <div aria-live="polite" className="mt-10 grid items-start gap-x-14 gap-y-8 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="flex items-center gap-4 lg:block lg:overflow-hidden lg:rounded-2xl lg:bg-surface">
          <Portrait
            portrait={player.portrait}
            team={player.team}
            eager
            logoSize={64}
            className="h-24 w-24 rounded-2xl lg:aspect-[5/4] lg:h-auto lg:w-full lg:rounded-none"
          />
          <div className="min-w-0 grow lg:p-5">
            <h2 className="text-[22px] font-semibold leading-tight lg:text-[24px]">
              <Link href={player.href as never} className="underline decoration-white/30 underline-offset-4 hover:decoration-white">
                {player.name}
              </Link>
            </h2>
            <p className="mt-1.5 text-soft">
              {player.team && `${nickname(player.team)}, `}
              {ordinal(player.rank)} of {here.players.length}
            </p>
            {player.status && (
              <p className={`mt-0.5 font-medium ${player.status === "snub" ? "text-brand" : ""}`}>{STATUS[player.status]}</p>
            )}
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 max-lg:hidden">
              <Box player={player} position={key} />
            </dl>
          </div>
        </div>
        <dl className="grid grid-cols-4 gap-3 border-y border-line py-4 lg:hidden">
          <Box player={player} position={key} />
        </dl>
        <GradeSteps player={player} />
      </div>
    </>
  );
}

function Box({ player, position }: { player: ProBowlPlayer; position: string }) {
  return positionInfo(position).box.map((b) => {
    const v = player.box[b.key];
    return (
      <div key={b.key} className="min-w-0">
        <dt className="truncate text-[14px] text-soft">{b.short ?? b.label}</dt>
        <dd className="text-[20px] font-semibold tabular-nums">{v == null ? "–" : b.format(v)}</dd>
      </div>
    );
  });
}
