import { TeamLogo } from "@/components/TeamLogo";
import { TEAMS } from "@/lib/teams";

/**
 * A player's pixel portrait on his team's colour. Without a portrait, the
 * team's logo on a plain tile. Decorative: the name is always beside it.
 */
export function Portrait({
  portrait,
  team,
  className = "",
  logoSize = 24,
  eager = false,
}: {
  portrait: string | null;
  team: string | null;
  /** Sets the size and corner radius. */
  className?: string;
  logoSize?: number;
  eager?: boolean;
}) {
  if (!portrait) {
    return (
      <span className={`grid shrink-0 place-items-center overflow-hidden bg-raised ${className}`}>
        {team && <TeamLogo abbr={team} size={logoSize} />}
      </span>
    );
  }
  return (
    <span
      className={`flex shrink-0 items-end justify-center overflow-hidden ${className}`}
      style={{
        backgroundColor: `color-mix(in oklab, ${TEAMS[team ?? ""]?.color ?? "#333"} 88%, white)`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={portrait}
        alt=""
        width={320}
        height={320}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="h-[94%] w-auto max-w-none"
      />
    </span>
  );
}
