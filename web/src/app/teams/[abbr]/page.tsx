import { TeamPage, teamMetadata } from "@/app/_views/TeamPage";
import { getTeams } from "@/lib/data/team";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getTeams()).map((t) => ({ abbr: t.abbr }));
}

type Props = { params: Promise<{ abbr: string }> };

export async function generateMetadata({ params }: Props) {
  return teamMetadata((await params).abbr);
}

export default async function Page({ params }: Props) {
  return <TeamPage abbr={(await params).abbr} />;
}
