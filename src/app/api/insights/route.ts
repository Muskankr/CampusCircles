import { NextRequest, NextResponse } from "next/server";
import { getCampusInsights, type InsightsScope } from "@/lib/insights-service";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawScope = searchParams.get("scope");
    const scope: InsightsScope =
      rawScope === "sample" || rawScope === "live" ? rawScope : "all";

    const insights = await getCampusInsights(scope);
    return NextResponse.json({ scope, insights });
  } catch (error) {
    console.error("Failed to compute campus insights:", error);
    return NextResponse.json(
      { error: "Unable to load campus demand intelligence." },
      { status: 500 },
    );
  }
}
