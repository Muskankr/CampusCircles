import { prisma } from "@/lib/db";
import type { CampusInsightsDTO, MealType } from "@/lib/types";
import type { Prisma } from "@prisma/client";

export type InsightsScope = "all" | "sample" | "live";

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
  scope: InsightsScope = "all",
): Promise<CampusInsightsDTO> {
  const where: Prisma.CircleWhereInput = {};
  if (scope === "sample") {
    where.isSample = true;
  } else if (scope === "live") {
    where.isSample = false;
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
  const mealMap = new Map<MealType, { circleCount: number; subtotal: number }>();
  for (const mt of MEAL_TYPES) {
    mealMap.set(mt, { circleCount: 0, subtotal: 0 });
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

    const cuisineEntry = cuisineMap.get(c.cuisine) ?? { circleCount: 0, itemCount: 0 };
    cuisineEntry.circleCount += 1;
    cuisineEntry.itemCount += circleItemUnits;
    cuisineMap.set(c.cuisine, cuisineEntry);

    const mealType = (MEAL_TYPES.includes(c.mealType as MealType)
      ? c.mealType
      : "DINNER") as MealType;
    const mealEntry = mealMap.get(mealType)!;
    mealEntry.circleCount += 1;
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
    provenance: {
      sampleNote:
        "Sample seeded batches, simulated ordering-window demand indices, and simulated weekly curves are demo fixtures for prototype visualization—not live Swiggy order telemetry.",
      primaryValidationStatus:
        "Primary student validation (surveys and hostel interviews) is planned and documented in the Campus Validation Research Plan; no real student research outcomes are claimed here.",
      privacyNote:
        "Strict privacy boundary: displays only anonymized batch-level aggregates, gate totals, and dish price bands. Student names, room numbers, UPI IDs, and individual carts are excluded.",
    },
  };
}
