import { TeamPage, teamMetadata } from "@/app/_views/TeamPage";
import { getTeams, getTeamSeasons } from "@/lib/data/team";

export const dynamicParams = false;

export async function generateStaticParams() {
  const [teams, seasons] = await Promise.all([getTeams(), getTeamSeasons()]);
  return teams.flatMap((t) => seasons.map((s) => ({ abbr: t.abbr, season: String(s) })));
}

type Props = { params: Promise<{ abbr: string; season: string }> };

export async function generateMetadata({ params }: Props) {
  const { abbr, season } = await params;
  return teamMetadata(abbr, Number(season));
}

export default async function Page({ params }: Props) {
  const { abbr, season } = await params;
  return <TeamPage abbr={abbr} season={Number(season)} />;
}
