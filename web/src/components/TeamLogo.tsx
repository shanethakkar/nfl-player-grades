import { TEAMS } from "@/lib/teams";

// The data calls the Rams "LA"; ESPN's image host calls them "lar".
const ESPN: Record<string, string> = { LA: "lar" };

export function TeamLogo({
  abbr,
  size = 24,
  decorative = true,
}: {
  abbr: string;
  size?: number;
  /** Set false when the logo is the only thing naming the team. */
  decorative?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://a.espncdn.com/i/teamlogos/nfl/500-dark/${ESPN[abbr] ?? abbr.toLowerCase()}.png`}
      alt={decorative ? "" : (TEAMS[abbr]?.name ?? abbr)}
      width={size}
      height={size}
      loading="lazy"
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}
