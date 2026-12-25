import Link from "next/link";

import { boardHref } from "@/lib/paths";
import { POSITIONS } from "@/lib/positions";

import { ScrollIntoRow } from "./ScrollIntoRow";

/** Links to every leaderboard: Overall, or one season. `current` null is all positions. */
export function PositionTabs({
  current,
  season,
  available,
}: {
  current: string | null;
  season: number | undefined;
  available: string[];
}) {
  const tabs = [
    { key: null, tab: "All", name: "All positions" },
    ...POSITIONS.filter((p) => available.includes(p.key)).map((p) => ({
      key: p.key as string,
      tab: p.tab,
      name: p.many,
    })),
  ];
  return (
    <ScrollIntoRow label="Position">
      {tabs.map((t) => (
        <Link
          key={t.tab}
          href={boardHref(t.key, season)}
          aria-label={t.key ? `${t.tab}, ${t.name}` : t.name}
          aria-current={t.key === current ? "page" : undefined}
          className="control min-w-11 shrink-0 px-4"
        >
          {t.tab}
        </Link>
      ))}
    </ScrollIntoRow>
  );
}
