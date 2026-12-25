import { TEAMS } from "@/lib/teams";

/** Logos in public/teams are 192px wide, twice the largest size they're shown at. */
export function TeamLogo({
  abbr,
  size = 24,
  decorative = true,
  className = "",
}: {
  abbr: string;
  size?: number;
  /** Set false when the logo is the only thing naming the team. */
  decorative?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/teams/${abbr}.webp`}
      alt={decorative ? "" : (TEAMS[abbr]?.name ?? abbr)}
      width={size}
      height={size}
      loading="lazy"
      className={`shrink-0 object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
