"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";

import { boardHref } from "@/lib/paths";
import { position as positionInfo } from "@/lib/positions";
import { nickname } from "@/lib/teams";
import { readUrl, writeUrl } from "@/lib/url-state";

import { Grade } from "./Grade";
import { MoreLink } from "./MoreLink";
import { Portrait } from "./Portrait";

type Best = { id: number; name: string; href: string | null; team: string | null; portrait: string | null; grade: number | null };

const FIRST = "QB";

/** The homepage's leaders, one position at a time: five on phones, ten on wider screens. */
export function BestByPosition({ title, lists }: { title: string; lists: { position: string; players: Best[] }[] }) {
  const [key, setKey] = useState(FIRST);
  const tabs = useRef<HTMLDivElement>(null);
  const { players } = lists.find((l) => l.position === key) ?? lists[0];
  const isLine = key === "OL";

  useLayoutEffect(() => {
    const picked = readUrl().get("best");
    if (!picked || !lists.some((l) => l.position === picked)) return;
    setKey(picked);
    const row = tabs.current!;
    const tab = row.querySelector<HTMLElement>(`[data-key="${picked}"]`)!;
    row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.clientWidth) / 2;
  }, [lists]);

  return (
    <>
      <h2 className="h2">{title}</h2>
      <div
        ref={tabs}
        role="group"
        aria-label="Position"
        className="scroll-x relative -mx-4 mt-7 flex gap-1.5 px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {lists.map(({ position }) => (
          <button
            key={position}
            type="button"
            data-key={position}
            aria-label={`${positionInfo(position).tab}, ${positionInfo(position).many}`}
            aria-pressed={position === key}
            onClick={() => {
              setKey(position);
              writeUrl({ best: position === FIRST ? null : position });
            }}
            className="control min-w-11 shrink-0 px-4"
          >
            {positionInfo(position).tab}
          </button>
        ))}
      </div>
      <ol aria-live="polite" className="mt-4 gap-x-14 md:grid md:grid-flow-col md:grid-cols-2 md:grid-rows-5">
        {players.map((p, i) => (
          <li key={p.id} className={i > 4 ? "max-md:hidden" : ""}>
            <Link href={p.href as never} className="row-link -mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 max-[349px]:gap-2">
              <span className="w-4 shrink-0 text-[15px] md:w-6 tabular-nums text-dim">{i + 1}</span>
              <Portrait portrait={p.portrait} team={p.team} className="h-12 w-12 rounded-xl" logoSize={30} />
              <span className="min-w-0 grow">
                <span className="block truncate text-[17px] font-medium leading-tight max-[349px]:text-[15px]">
                  {isLine && p.team ? nickname(p.team) : p.name}
                </span>
                {!isLine && p.team && (
                  <span className="mt-0.5 block text-[14px] leading-tight text-soft">{nickname(p.team)}</span>
                )}
              </span>
              <Grade value={p.grade} className="text-[26px]" />
            </Link>
          </li>
        ))}
      </ol>
      <div className="mt-6">
        <MoreLink href={boardHref(key)}>All {positionInfo(key).many.toLowerCase()}</MoreLink>
      </div>
    </>
  );
}
