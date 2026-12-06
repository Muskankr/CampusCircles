import { InsightsDashboardClient } from "@/components/InsightsDashboardClient";
import { listCampusGates } from "@/lib/circle-service";
import { getCampusInsights } from "@/lib/insights-service";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const [initialInsights, gates] = await Promise.all([
    getCampusInsights({ scope: "all" }),
    listCampusGates(),
  ]);
  return <InsightsDashboardClient initialInsights={initialInsights} gates={gates} />;
}
