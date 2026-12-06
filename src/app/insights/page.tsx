import { InsightsDashboardClient } from "@/components/InsightsDashboardClient";
import { getCampusInsights } from "@/lib/insights-service";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const initialInsights = await getCampusInsights("all");
  return <InsightsDashboardClient initialInsights={initialInsights} />;
}
