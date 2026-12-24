"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";

/** A dropdown that goes to another page: seasons, teams. */
export function SelectNav({
  label,
  value,
  options,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
}) {
  const router = useRouter();
  return (
    <span className="relative inline-flex">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => router.push(e.target.value as never)}
        className="control cursor-pointer appearance-none pr-11"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={18}
        aria-hidden
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-soft"
      />
    </span>
  );
}
