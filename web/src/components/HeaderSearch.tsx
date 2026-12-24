"use client";

import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { SearchBox } from "./SearchBox";

/** Search from any page: a button, or the "/" key. */
export function HeaderSearch() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest("input, textarea, select");
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="control w-11 px-0 lg:w-auto lg:px-5"
      >
        <Search size={18} aria-hidden />
        <span className="hidden lg:inline">Search</span>
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        aria-label="Search players and teams"
        className="mx-auto mt-3 w-[min(600px,calc(100vw-24px))] rounded-[32px] bg-surface p-3 text-ink sm:mt-[12vh]"
      >
        {open && (
          <div className="flex items-start gap-2">
            <div className="min-w-0 grow">
              <SearchBox autoFocus floating={false} onNavigate={() => setOpen(false)} />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close search"
              className="control h-14 w-14 shrink-0 px-0"
            >
              <X size={20} aria-hidden />
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
