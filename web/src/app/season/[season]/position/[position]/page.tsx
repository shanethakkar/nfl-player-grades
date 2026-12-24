import { BoardPage, boardMetadata } from "@/app/_views/BoardPage";
import { getBoards } from "@/lib/data/seasons";

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getBoards()).map((b) => ({ season: String(b.season), position: b.position }));
}

type Props = { params: Promise<{ season: string; position: string }> };

export async function generateMetadata({ params }: Props) {
  const { season, position } = await params;
  return boardMetadata(position, Number(season));
}

export default async function Page({ params }: Props) {
  const { season, position } = await params;
  return <BoardPage positionKey={position} season={Number(season)} />;
}
