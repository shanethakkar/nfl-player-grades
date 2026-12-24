import { TeamsPage, teamsMetadata } from "@/app/_views/TeamsPage";
import { getTeamSeasons } from "@/lib/data/team";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getTeamSeasons()).map((season) => ({ season: String(season) }));
}

type Props = { params: Promise<{ season: string }> };

export async function generateMetadata({ params }: Props) {
  return teamsMetadata(Number((await params).season));
}

export default async function Page({ params }: Props) {
  return <TeamsPage season={Number((await params).season)} />;
}
