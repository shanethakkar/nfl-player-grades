import { TeamsPage, teamsMetadata } from "../../_views/TeamsPage";

export const generateMetadata = () => teamsMetadata("overall");

export default function Page() {
  return <TeamsPage view="overall" />;
}
