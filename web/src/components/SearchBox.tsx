"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import type { SearchHit } from "@/lib/data/player";

import { Grade } from "./Grade";
import { Portrait } from "./Portrait";

const MAX_HITS = 7;

// One download per visit, shared by every search box.
let index: Promise<SearchHit[]> | undefined;
function loadIndex(): Promise<SearchHit[]> {
  index ??= fetch("/api/players/search-index")
    .then((r) => {
      if (!r.ok) throw new Error(`search index: ${r.status}`);
      return r.json();
    })
    .catch((error) => {
      index = undefined; // let the next focus try again
      throw error;
    });
  return index;
}

/** Lowercase, without accents or punctuation, so "jamarr" finds Ja'Marr. */
function fold(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .toLowerCase();
}

export function SearchBox({
  autoFocus = false,
  onNavigate,
  floating = true,
}: {
  autoFocus?: boolean;
  onNavigate?: () => void;
  /** Results open over the page; false lays them out below the box. */
  floating?: boolean;
}) {
  const router = useRouter();
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const load = () => {
    loadIndex().then(
      (all) => {
        setHits(all);
        setFailed(false);
      },
      () => setFailed(true),
    );
  };

  useEffect(() => {
    if (autoFocus) load();
  }, [autoFocus]);

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const folded = useMemo(() => hits?.map((h) => ({ hit: h, name: fold(h.name) })), [hits]);
  const q = fold(query).trim();
  const results = useMemo(() => {
    if (!folded || !q) return [];
    // The index is already in order of prominence; names that start a word
    // with the query come before names that merely contain it.
    const starts = folded.filter((f) => f.name.startsWith(q) || f.name.includes(` ${q}`));
    const contains = folded.filter((f) => f.name.includes(q) && !starts.includes(f));
    return [...starts, ...contains].slice(0, MAX_HITS).map((f) => f.hit);
  }, [folded, q]);

  const showing = open && q.length > 0;
  const go = (hit: SearchHit) => {
    setOpen(false);
    setQuery("");
    onNavigate?.();
    router.push(hit.href as never);
  };

  return (
    <div ref={box} className="relative w-full">
      <label className="flex h-14 items-center gap-3 rounded-full bg-raised pl-5 pr-4 focus-within:outline focus-within:outline-2 focus-within:outline-ink">
        <Search size={20} className="shrink-0 text-soft" aria-hidden />
        <input
          type="text"
          role="combobox"
          aria-label="Search players and teams"
          aria-expanded={showing}
          aria-controls={listId}
          aria-activedescendant={showing && results[active] ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          autoFocus={autoFocus}
          placeholder="Search any player or team"
          value={query}
          onFocus={() => {
            load();
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && results[active]) {
              go(results[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="h-full w-full min-w-0 bg-transparent text-[17px] text-ink outline-none placeholder:text-dim"
        />
      </label>

      {showing && (
        <div
          className={
            floating
              ? "absolute inset-x-0 top-[calc(100%+8px)] z-30 overflow-hidden rounded-3xl bg-raised p-2 shadow-2xl shadow-black/60"
              : "mt-3"
          }
        >
          <ul id={listId} role="listbox" aria-label="Results">
            {results.map((hit, i) => (
              <li
                key={hit.href}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onPointerMove={() => setActive(i)}
                onClick={() => go(hit)}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 ${i === active ? "bg-white/10" : ""}`}
              >
                <Portrait portrait={hit.portrait} team={hit.team} className="h-10 w-10 rounded-xl" />
                <span className="min-w-0 grow">
                  <span className="block truncate font-medium">{hit.name}</span>
                  <span className="block text-[14px] leading-tight text-soft">
                    {[hit.position, hit.team].filter(Boolean).join(", ")}
                  </span>
                </span>
                {hit.rating != null && <Grade value={hit.rating} className="text-[20px]" />}
              </li>
            ))}
          </ul>
          {results.length === 0 && (
            <p className="px-3 py-2.5 text-soft" role="status">
              {failed
                ? "Search didn't load. Check your connection and try again."
                : hits
                  ? "No player or team by that name."
                  : "Loading players"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
