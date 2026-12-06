import { prisma } from "@/lib/db";
import { MEAL_TYPE_LABELS } from "@/lib/format";
import type { CampusInsightsDTO, MealType } from "@/lib/types";
import type { Prisma } from "@prisma/client";


export type InsightsScope = "all" | "sample" | "live";
export type InsightsDateRange = "all" | "24h" | "7d" | "30d";

export interface InsightsFilterOptions {
  scope?: InsightsScope;
  dateRange?: InsightsDateRange;
  mealType?: MealType | "ALL";
  gateId?: string | "ALL";
}

const MEAL_TYPES: MealType[] = ["LUNCH", "SNACKS", "DINNER", "LATE_NIGHT"];

const SIMULATED_WINDOW_BASELINES: Array<{
  windowLabel: string;
  mealType: MealType;
  simulatedDemandIndex: number;
}> = [
    {
      windowLabel: "12:30 – 13:45 (Lunch Break)",
      mealType: "LUNCH",
      simulatedDemandIndex: 64,
    },
    {
      windowLabel: "17:00 – 18:30 (Post-Lab Snacks)",
      mealType: "SNACKS",
      simulatedDemandIndex: 72,
    },
    {
      windowLabel: "20:00 – 21:30 (Hostel Dinner)",
      mealType: "DINNER",
      simulatedDemandIndex: 92,
    },
    {
      windowLabel: "22:30 – 00:30 (Late-Night Study)",
      mealType: "LATE_NIGHT",
      simulatedDemandIndex: 86,
    },
  ];

const SIMULATED_WEEKLY_TRENDS: CampusInsightsDTO["simulatedTrends"] = [
  { dayLabel: "Mon", simulatedBatches: 14, simulatedAvgGroupSize: 3.1, isSimulated: true },
  { dayLabel: "Tue", simulatedBatches: 16, simulatedAvgGroupSize: 3.2, isSimulated: true },
  { dayLabel: "Wed", simulatedBatches: 19, simulatedAvgGroupSize: 3.4, isSimulated: true },
  { dayLabel: "Thu", simulatedBatches: 21, simulatedAvgGroupSize: 3.5, isSimulated: true },
  { dayLabel: "Fri", simulatedBatches: 28, simulatedAvgGroupSize: 4.1, isSimulated: true },
  { dayLabel: "Sat", simulatedBatches: 34, simulatedAvgGroupSize: 4.4, isSimulated: true },
  { dayLabel: "Sun", simulatedBatches: 31, simulatedAvgGroupSize: 4.2, isSimulated: true },
];

function getPriceBand(unitPrice: number): string {
  if (unitPrice <= 120) return "≤ ₹120 (Budget)";
  if (unitPrice <= 200) return "₹121 – ₹200 (Sweet Spot)";
  if (unitPrice <= 300) return "₹201 – ₹300 (Mains)";
  return "> ₹300 (Shareable / Combos)";
}

/**
 * Computes privacy-safe, batch-level campus demand intelligence from SQLite
 * plus clearly labeled simulated baseline patterns for prototype visualization.
 * Never exposes individual student names, room numbers, UPI handles, or personal carts.
 */
export async function getCampusInsights(
  filters: InsightsFilterOptions | InsightsScope = {},
): Promise<CampusInsightsDTO> {
  const opts: InsightsFilterOptions =
    typeof filters === "string" ? { scope: filters } : filters;

  const scope: InsightsScope = opts.scope ?? "all";
  const dateRange: InsightsDateRange = opts.dateRange ?? "all";
  const mealFilter = opts.mealType && opts.mealType !== "ALL" ? opts.mealType : undefined;
  const gateFilter = opts.gateId && opts.gateId !== "ALL" ? opts.gateId : undefined;

  const where: Prisma.CircleWhereInput = {};
  if (scope === "sample") {
    where.isSample = true;
  } else if (scope === "live") {
    where.isSample = false;
  }

  if (dateRange !== "all") {
    const hours =
      dateRange === "24h" ? 24 : dateRange === "7d" ? 24 * 7 : 24 * 30;
    where.createdAt = {
      gte: new Date(Date.now() - hours * 60 * 60 * 1000),
    };
  }

  if (mealFilter) {
    where.mealType = mealFilter;
  }

  if (gateFilter) {
    where.hostelGateId = gateFilter;
  }

  const [circles, allGates] = await Promise.all([
    prisma.circle.findMany({
      where,
      include: {
        hostelGate: true,
        members: { select: { id: true } },
        items: {
          select: {
            memberId: true,
            unitPrice: true,
            quantity: true,
          },
        },
      },
    }),
    prisma.campusGate.findMany({
      orderBy: { hostelName: "asc" },
    }),
  ]);

  let sampleCircles = 0;
  let userCreatedCircles = 0;
  let openCircles = 0;
  let lockedCircles = 0;
  let totalParticipations = 0;
  let totalOrderingMembers = 0;
  let totalBasketSubtotal = 0;

  const cuisineMap = new Map<string, { circleCount: number; itemCount: number }>();
  const mealMap = new Map<MealType, { circleCount: number; openCount: number; subtotal: number }>();
  for (const mt of MEAL_TYPES) {
    mealMap.set(mt, { circleCount: 0, openCount: 0, subtotal: 0 });
  }

  const bandOrder = [
    "≤ ₹120 (Budget)",
    "₹121 – ₹200 (Sweet Spot)",
    "₹201 – ₹300 (Mains)",
    "> ₹300 (Shareable / Combos)",
  ];
  const priceBandMap = new Map<string, number>();
  for (const band of bandOrder) {
    priceBandMap.set(band, 0);
  }
  let totalUnitCount = 0;

  const gateMap = new Map<
    string,
    { gateId: string; hostelName: string; gateLabel: string; circleCount: number; totalParticipants: number }
  >();
  for (const g of allGates) {
    gateMap.set(g.id, {
      gateId: g.id,
      hostelName: g.hostelName,
      gateLabel: g.gateLabel,
      circleCount: 0,
      totalParticipants: 0,
    });
  }

  const belowThresholdBatches: Array<{
    title: string;
    mealType: MealType;
    gateLabel: string;
    needed: number;
  }> = [];

  for (const c of circles) {
    if (c.isSample) sampleCircles += 1;
    else userCreatedCircles += 1;

    if (c.status === "OPEN") openCircles += 1;
    else lockedCircles += 1;

    totalParticipations += c.members.length;

    const orderingMemberIds = new Set<string>();
    let circleSubtotal = 0;
    let circleItemUnits = 0;

    for (const item of c.items) {
      if (item.quantity <= 0) continue;
      orderingMemberIds.add(item.memberId);
      circleSubtotal += item.unitPrice * item.quantity;
      circleItemUnits += item.quantity;
      totalUnitCount += item.quantity;

      const band = getPriceBand(item.unitPrice);
      priceBandMap.set(band, (priceBandMap.get(band) ?? 0) + item.quantity);
    }

    totalOrderingMembers += orderingMemberIds.size;
    totalBasketSubtotal += circleSubtotal;

    if (c.status === "OPEN" && orderingMemberIds.size < c.minParticipants) {
      belowThresholdBatches.push({
        title: c.title,
        mealType: (MEAL_TYPES.includes(c.mealType as MealType)
          ? c.mealType
          : "DINNER") as MealType,
        gateLabel: c.hostelGate.gateLabel,
        needed: c.minParticipants - orderingMemberIds.size,
      });
    }

    const cuisineEntry = cuisineMap.get(c.cuisine) ?? { circleCount: 0, itemCount: 0 };
    cuisineEntry.circleCount += 1;
    cuisineEntry.itemCount += circleItemUnits;
    cuisineMap.set(c.cuisine, cuisineEntry);

    const mealType = (MEAL_TYPES.includes(c.mealType as MealType)
      ? c.mealType
      : "DINNER") as MealType;
    const mealEntry = mealMap.get(mealType)!;
    mealEntry.circleCount += 1;
    if (c.status === "OPEN") mealEntry.openCount += 1;
    mealEntry.subtotal += circleSubtotal;

    const gateEntry = gateMap.get(c.hostelGateId);
    if (gateEntry) {
      gateEntry.circleCount += 1;
      gateEntry.totalParticipants += c.members.length;
    }
  }

  const circleCount = circles.length;

  const cuisines = Array.from(cuisineMap.entries())
    .map(([cuisine, stats]) => ({
      cuisine,
      circleCount: stats.circleCount,
      itemCount: stats.itemCount,
    }))
    .sort((a, b) => b.circleCount - a.circleCount || b.itemCount - a.itemCount);

  const mealTypes = MEAL_TYPES.map((mealType) => {
    const entry = mealMap.get(mealType)!;
    return {
      mealType,
      circleCount: entry.circleCount,
      subtotal: entry.subtotal,
    };
  });

  const priceBands = bandOrder.map((band) => {
    const itemCount = priceBandMap.get(band) ?? 0;
    const sharePercent =
      totalUnitCount > 0 ? Math.round((itemCount / totalUnitCount) * 100) : 0;
    return {
      band,
      itemCount,
      sharePercent,
    };
  });

  const gates = Array.from(gateMap.values()).sort(
    (a, b) => b.circleCount - a.circleCount || b.totalParticipants - a.totalParticipants,
  );

  const orderingWindows = SIMULATED_WINDOW_BASELINES.map((win) => ({
    windowLabel: win.windowLabel,
    mealType: win.mealType,
    dbCircleCount: mealMap.get(win.mealType)?.circleCount ?? 0,
    simulatedDemandIndex: win.simulatedDemandIndex,
    isSimulatedBaseline: true as const,
  }));

  // Derive Unmet Demand Opportunities
  const unmetDemandOpportunities: CampusInsightsDTO["unmetDemandOpportunities"] = [];

  for (const win of SIMULATED_WINDOW_BASELINES) {
    const openCount = mealMap.get(win.mealType)?.openCount ?? 0;
    if (win.simulatedDemandIndex >= 70 && openCount === 0) {
      unmetDemandOpportunities.push({
        title: `Open batch gap: ${MEAL_TYPE_LABELS[win.mealType]}`,
        mealType: win.mealType,
        gateLabel:
          gateFilter
            ? (allGates.find((g) => g.id === gateFilter)?.gateLabel ?? "Selected Gate")
            : "Across Campus Gates",
        reason: `Simulated demand index is ${win.simulatedDemandIndex}/100 for ${win.windowLabel}, but 0 open batches exist in this filter.`,
        opportunityType: "GAP_WINDOW",
      });
    }
  }

  for (const batch of belowThresholdBatches.slice(0, 2)) {
    unmetDemandOpportunities.push({
      title: `${batch.title} needs ${batch.needed} more student(s)`,
      mealType: batch.mealType,
      gateLabel: batch.gateLabel,
      reason: `Open circle is currently below its minimum participant threshold; joining unlocks shared fee-splitting readiness.`,
      opportunityType: "BELOW_THRESHOLD",
    });
  }

  const budgetUnits =
    (priceBandMap.get("≤ ₹120 (Budget)") ?? 0) +
    (priceBandMap.get("₹121 – ₹200 (Sweet Spot)") ?? 0);
  if (totalUnitCount > 0 && budgetUnits / totalUnitCount >= 0.45) {
    const pct = Math.round((budgetUnits / totalUnitCount) * 100);
    unmetDemandOpportunities.push({
      title: `${pct}% of ordered items are ≤ ₹200`,
      mealType: mealFilter ?? "SNACKS",
      gateLabel: "Campus-Wide Price Band",
      reason: `High concentration of low-ticket student items where solo ~₹74 fixed fees represent >35% of food spend—strong batching fit.`,
      opportunityType: "PRICE_SWEET_SPOT",
    });
  }

  return {
    totals: {
      totalCircles: circleCount,
      sampleCircles,
      userCreatedCircles,
      openCircles,
      lockedCircles,
      totalParticipations,
      avgOrderingMembersPerBatch:
        circleCount > 0
          ? Math.round((totalOrderingMembers / circleCount) * 10) / 10
          : 0,
      avgBasketSubtotal:
        circleCount > 0 ? Math.round(totalBasketSubtotal / circleCount) : 0,
    },
    cuisines,
    mealTypes,
    priceBands,
    gates,
    orderingWindows,
    simulatedTrends: SIMULATED_WEEKLY_TRENDS,
    unmetDemandOpportunities,
    provenance: {
      sampleNote:
        "Sample seeded batches, simulated ordering-window demand indices, and simulated weekly curves are demo fixtures for prototype visualization—not live Swiggy order telemetry.",
      primaryValidationStatus:
        "Primary student validation (surveys and hostel interviews) is planned and documented in docs/CAMPUS_VALIDATION_PLAN.md; no real student research outcomes are claimed.",
      privacyNote:
        "Strict privacy boundary: displays only anonymized batch-level aggregates, gate totals, and dish price bands. Student names, room numbers, UPI IDs, and individual carts are never exposed.",
      calculationMethodology:
        "KPIs, meal-slot totals, cuisine counts, gate volumes, and dish price bands are computed directly from SQLite Circle/CircleCartItem rows matching the active filters. Avg Ordering Students counts distinct members with ≥1 cart item per batch. Ordering-window demand indices (0–100) and Mon–Sun curves are explicitly labeled simulated baselines.",
    },
  };
}
