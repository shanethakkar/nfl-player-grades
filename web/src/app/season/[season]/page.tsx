import { BoardPage, boardMetadata } from "@/app/_views/BoardPage";
import { getSeasons } from "@/lib/data/seasons";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getSeasons()).map((season) => ({ season: String(season) }));
}

type Props = { params: Promise<{ season: string }> };

export async function generateMetadata({ params }: Props) {
  return boardMetadata(null, Number((await params).season));
}

export default async function Page({ params }: Props) {
  return <BoardPage positionKey={null} season={Number((await params).season)} />;
}
