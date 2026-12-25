"use client";

import { useEffect, useSyncExternalStore } from "react";

import { writeUrl } from "./url-state";

/**
 * How much detail to show, kept for the whole site and between visits.
 * `list` and `stats` are both basic; they only differ on the player lists.
 *
 * DETAIL_SCRIPT (in the layout) puts the choice on <html> before the page
 * paints, and `.advanced-only` in globals.css hides what basic leaves out.
 */
export type Detail = "list" | "stats" | "advanced";

let current: Detail =
  typeof document === "undefined" ? "list" : ((document.documentElement.dataset.view as Detail | undefined) ?? "list");
/** What turning advanced off goes back to. */
let basic: Detail = current === "stats" ? "stats" : "list";
const listeners = new Set<() => void>();

export const getDetail = () => current;

/** Saves the choice. An address with a `view` never gets here, so opening a shared link doesn't change the setting. */
export function setDetail(next: Detail): void {
  current = next;
  if (next !== "advanced") basic = next;
  document.documentElement.dataset.view = next;
  try {
    localStorage.setItem("view", next);
  } catch {
    // Private windows can refuse storage. The choice still holds for this visit.
  }
  listeners.forEach((l) => l());
}

export const setAdvanced = (on: boolean) => setDetail(on ? "advanced" : basic);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current choice, kept in the address so a shared link opens the same way. */
export function useDetail({ lists = false }: { lists?: boolean } = {}): Detail {
  const detail = useSyncExternalStore(subscribe, getDetail, () => "list" as const);
  const shown = detail === "advanced" || (lists && detail === "stats") ? detail : null;
  useEffect(() => {
    // After the router has started, or it would miss the change.
    const later = setTimeout(() => writeUrl({ view: shown }));
    return () => clearTimeout(later);
  }, [shown]);
  return detail;
}
