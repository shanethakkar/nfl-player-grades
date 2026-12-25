import { BoardPage, boardMetadata } from "../_views/BoardPage";

export const generateMetadata = () => boardMetadata(null, "overall");

export default function Page() {
  return <BoardPage positionKey={null} view="overall" />;
}
