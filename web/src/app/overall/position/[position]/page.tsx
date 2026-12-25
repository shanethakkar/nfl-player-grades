import { BoardPage, boardMetadata } from "@/app/_views/BoardPage";
import { getBoards, getSeasons } from "@/lib/data/seasons";

export const dynamicParams = false;

export async function generateStaticParams() {
  const [[latest], boards] = await Promise.all([getSeasons(), getBoards()]);
  return boards.filter((b) => b.season === latest).map((b) => ({ position: b.position }));
}

type Props = { params: Promise<{ position: string }> };

export async function generateMetadata({ params }: Props) {
  return boardMetadata((await params).position, "overall");
}

export default async function Page({ params }: Props) {
  return <BoardPage positionKey={(await params).position} view="overall" />;
}
