import { TeamsPage, teamsMetadata } from "../_views/TeamsPage";

export const generateMetadata = () => teamsMetadata();

export default function Page() {
  return <TeamsPage />;
}
