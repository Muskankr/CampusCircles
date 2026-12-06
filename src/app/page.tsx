import { CampusHubClient } from "@/components/CampusHubClient";
import { listCampusGates, listCircleSummaries } from "@/lib/circle-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [circles, gates] = await Promise.all([
    listCircleSummaries(),
    listCampusGates(),
  ]);

  return <CampusHubClient initialCircles={circles} gates={gates} />;
}
