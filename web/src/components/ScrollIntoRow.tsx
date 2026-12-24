"use client";

import { useEffect, useRef } from "react";

/** A row of tabs that scrolls sideways on phones, starting at the current one. */
export function ScrollIntoRow({ label, children }: { label: string; children: React.ReactNode }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = row.current;
    const tab = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && tab) el.scrollLeft = tab.offsetLeft - (el.clientWidth - tab.clientWidth) / 2;
  }, []);
  return (
    <nav
      ref={row}
      aria-label={label}
      className="scroll-x relative -mx-4 flex gap-1.5 px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {children}
    </nav>
  );
}
