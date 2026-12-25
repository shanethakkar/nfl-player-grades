"use client";

import { setAdvanced, useDetail } from "@/lib/detail";

/** Basic or advanced, for the whole site. */
export function DetailToggle({ className = "" }: { className?: string }) {
  const advanced = useDetail() === "advanced";
  return (
    <div role="group" aria-label="Detail" className={`flex gap-1.5 ${className}`}>
      {[false, true].map((on) => (
        <button
          key={String(on)}
          type="button"
          aria-pressed={advanced === on}
          onClick={() => setAdvanced(on)}
          className="control px-4 max-[359px]:px-3 max-[359px]:text-[14px]"
        >
          {on ? "Advanced" : "Basic"}
        </button>
      ))}
    </div>
  );
}
