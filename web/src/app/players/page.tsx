import { BoardPage, boardMetadata } from "../_views/BoardPage";

export const generateMetadata = () => boardMetadata(null);

export default function Page() {
  return <BoardPage positionKey={null} />;
}
