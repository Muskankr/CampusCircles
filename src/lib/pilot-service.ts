import { prisma } from "@/lib/db";
import type { PilotTelemetryDTO } from "@/lib/pilot-model";

function getBudgetBand(unitPrice: number): string {
  if (unitPrice <= 120) return "≤ ₹120 (Budget)";
  if (unitPrice <= 200) return "₹121 – ₹200 (Sweet Spot)";
  if (unitPrice <= 300) return "₹201 – ₹300 (Mains)";
  return "> ₹300 (Shareable / Combos)";
}

/**
 * Aggregates prototype database telemetry for the Campus Pilot Command Center.
 * Strictly distinguishes sample seeded records from user-created batches and
 * computes repeat participation server-side without exposing student PII.
 */
export async function getPilotTelemetry(): Promise<PilotTelemetryDTO> {
  const circles = await prisma.circle.findMany({
    include: {
      members: {
        select: {
          id: true,
          displayName: true,
          roomNumber: true,
        },
      },
      items: {
        select: {
          memberId: true,
          unitPrice: true,
          quantity: true,
        },
      },
    },
  });

  let sampleCircles = 0;
  let userCreatedCircles = 0;
  let activeOpenBatches = 0;
  let lockedBatches = 0;
  let completedBatches = 0;
  let totalParticipants = 0;
  let totalOrderingMembers = 0;
  let thresholdMetBatches = 0;

  const participantAppearances = new Map<string, number>();
  const cuisineMap = new Map<string, { circleCount: number; itemCount: number }>();

  const bandOrder = [
    "≤ ₹120 (Budget)",
    "₹121 – ₹200 (Sweet Spot)",
    "₹201 – ₹300 (Mains)",
    "> ₹300 (Shareable / Combos)",
  ];
  const bandCounts = new Map<string, number>();
  for (const band of bandOrder) bandCounts.set(band, 0);
  let totalUnits = 0;

  for (const c of circles) {
    if (c.isSample) sampleCircles += 1;
    else userCreatedCircles += 1;

    if (c.status === "OPEN") activeOpenBatches += 1;
    else lockedBatches += 1;

    if (c.orderStage === "COMPLETED") completedBatches += 1;

    totalParticipants += c.members.length;
    for (const m of c.members) {
      const anonKey = `${m.displayName.trim().toLowerCase()}::${m.roomNumber.trim().toLowerCase()}`;
      participantAppearances.set(
        anonKey,
        (participantAppearances.get(anonKey) ?? 0) + 1,
      );
    }

    const orderingIds = new Set<string>();
    let circleUnits = 0;
    for (const item of c.items) {
      if (item.quantity <= 0) continue;
      orderingIds.add(item.memberId);
      circleUnits += item.quantity;
      totalUnits += item.quantity;
      const band = getBudgetBand(item.unitPrice);
      bandCounts.set(band, (bandCounts.get(band) ?? 0) + item.quantity);
    }

    totalOrderingMembers += orderingIds.size;
    if (orderingIds.size >= c.minParticipants) {
      thresholdMetBatches += 1;
    }

    const cuisineEntry = cuisineMap.get(c.cuisine) ?? { circleCount: 0, itemCount: 0 };
    cuisineEntry.circleCount += 1;
    cuisineEntry.itemCount += circleUnits;
    cuisineMap.set(c.cuisine, cuisineEntry);
  }

  let repeatParticipantsObserved = 0;
  for (const appearances of participantAppearances.values()) {
    if (appearances >= 2) repeatParticipantsObserved += 1;
  }

  const totalCircles = circles.length;

  return {
    counts: {
      totalCircles,
      sampleCircles,
      userCreatedCircles,
      activeOpenBatches,
      lockedBatches,
      completedBatches,
      avgParticipantsPerBatch:
        totalCircles > 0
          ? Math.round((totalParticipants / totalCircles) * 10) / 10
          : 0,
      avgOrderingMembersPerBatch:
        totalCircles > 0
          ? Math.round((totalOrderingMembers / totalCircles) * 10) / 10
          : 0,
      repeatParticipantsObserved,
    },
    funnel: [
      {
        stage: "1. Joined Participants",
        count: totalParticipants,
        note: "Students who joined a circle via code or Hub",
      },
      {
        stage: "2. Active Ordering Members",
        count: totalOrderingMembers,
        note: "Joined participants with ≥1 dish in cart",
      },
      {
        stage: "3. Threshold-Met Batches",
        count: thresholdMetBatches,
        note: "Circles reaching their minimum ordering participant target",
      },
      {
        stage: "4. Locked Batches",
        count: lockedBatches,
        note: "Circles frozen by Captain for gate drop",
      },
      {
        stage: "5. Completed Gate Pickups",
        count: completedBatches,
        note: "Simulated batches marked Collected at hostel gate",
      },
    ],
    popularCuisines: Array.from(cuisineMap.entries())
      .map(([cuisine, stats]) => ({
        cuisine,
        circleCount: stats.circleCount,
        itemCount: stats.itemCount,
      }))
      .sort((a, b) => b.circleCount - a.circleCount || b.itemCount - a.itemCount),
    budgetSegments: bandOrder.map((band) => {
      const count = bandCounts.get(band) ?? 0;
      return {
        band,
        itemCount: count,
        sharePercent: totalUnits > 0 ? Math.round((count / totalUnits) * 100) : 0,
      };
    }),
    provenanceNote:
      "Counts above come from local SQLite prototype records (sample seeded batches + your live demo batches). Business impact projections below are modeled from explicit assumptions, not verified Swiggy pilot results.",
  };
}
