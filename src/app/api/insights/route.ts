import { NextRequest, NextResponse } from "next/server";
import {
  getCampusInsights,
  type InsightsDateRange,
  type InsightsScope,
} from "@/lib/insights-service";
import type { MealType } from "@/lib/types";

const VALID_MEAL_TYPES: MealType[] = ["LUNCH", "SNACKS", "DINNER", "LATE_NIGHT"];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawScope = searchParams.get("scope");
    const scope: InsightsScope =
      rawScope === "sample" || rawScope === "live" ? rawScope : "all";

    const rawDate = searchParams.get("dateRange");
    const dateRange: InsightsDateRange =
      rawDate === "24h" || rawDate === "7d" || rawDate === "30d" ? rawDate : "all";

    const rawMeal = searchParams.get("mealType");
    const mealType: MealType | "ALL" =
      rawMeal && VALID_MEAL_TYPES.includes(rawMeal as MealType)
        ? (rawMeal as MealType)
        : "ALL";

    const gateId = searchParams.get("gateId") || "ALL";

    const insights = await getCampusInsights({
      scope,
      dateRange,
      mealType,
      gateId,
    });
    return NextResponse.json({
      filters: { scope, dateRange, mealType, gateId },
      insights,
    });
  } catch (error) {
    console.error("Failed to compute campus insights:", error);
    return NextResponse.json(
      { error: "Unable to load campus demand intelligence." },
      { status: 500 },
    );
  }
}
