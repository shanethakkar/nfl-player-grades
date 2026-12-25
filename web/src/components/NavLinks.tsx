"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/players", label: "Players", match: /^\/(players|position|season|overall)/ },
  { href: "/teams", label: "Teams", match: /^\/teams/ },
  { href: "/methodology", label: "How it works", match: /^\/methodology/ },
] as const;

export function NavLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="flex items-center gap-4 text-[15px] max-[349px]:gap-3 max-[349px]:text-[14px] sm:gap-6 sm:text-[16px]">
      {LINKS.map(({ href, label, match }) => {
        const here = match.test(path);
        return (
          <Link
            key={href}
            href={href as never}
            aria-current={here ? "page" : undefined}
            className={`whitespace-nowrap py-3 font-medium transition-colors ${here ? "text-ink" : "text-soft hover:text-ink"}`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
