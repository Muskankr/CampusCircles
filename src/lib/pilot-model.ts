import type { MealType } from "@/lib/types";

export interface PilotConfigInput {
  gateId: string;
  pilotDurationDays: number;
  minBatchSize: number;
  orderingWindows: MealType[];
  targetBatchesPerDay: number;
  targetParticipationPercent: number;
  evaluationMetrics: string[];
}

export interface PilotImpactProjection {
  totalProjectedBatches: number;
  totalProjectedStudentOrders: number;
  projectedConsolidatedDrops: number;
  soloTripsAvoided: number;
  estimatedStudentFeeSavingsPerOrder: number;
  estimatedStudentFeeSavingsTotal: number;
  projectedPilotGovINR: number;
  assumptions: string[];
}

export interface PilotTelemetryDTO {
  counts: {
    totalCircles: number;
    sampleCircles: number;
    userCreatedCircles: number;
    activeOpenBatches: number;
    lockedBatches: number;
    completedBatches: number;
    avgParticipantsPerBatch: number;
    avgOrderingMembersPerBatch: number;
    repeatParticipantsObserved: number;
  };
  funnel: Array<{
    stage: string;
    count: number;
    note: string;
  }>;
  popularCuisines: Array<{
    cuisine: string;
    circleCount: number;
    itemCount: number;
  }>;
  budgetSegments: Array<{
    band: string;
    itemCount: number;
    sharePercent: number;
  }>;
  provenanceNote: string;
}

const ASSUMED_SOLO_FIXED_FEE_INR = 74; // ₹49 delivery + ₹10 platform + ₹15 packaging
const ASSUMED_AVG_DISH_SPEND_INR = 185;

/**
 * Deterministic scenario model for evaluating campus pilot hypotheses.
 * All outputs are explicitly derived from stated assumptions — never claimed
 * as actual historical Swiggy results.
 */
export function calculatePilotImpactScenario(
  config: PilotConfigInput,
): PilotImpactProjection {
  const days = Math.max(1, Math.min(90, Math.round(config.pilotDurationDays)));
  const batchSize = Math.max(2, Math.min(12, Math.round(config.minBatchSize)));
  const dailyBatches = Math.max(1, Math.min(50, Math.round(config.targetBatchesPerDay)));
  const windowFactor = Math.max(1, config.orderingWindows.length) / 2;
  const participationFactor = Math.max(10, Math.min(100, config.targetParticipationPercent)) / 100;

  const totalProjectedBatches = Math.max(
    1,
    Math.round(days * dailyBatches * windowFactor * participationFactor),
  );
  const totalProjectedStudentOrders = totalProjectedBatches * batchSize;
  const projectedConsolidatedDrops = totalProjectedBatches;
  const soloTripsAvoided = Math.max(
    0,
    totalProjectedStudentOrders - projectedConsolidatedDrops,
  );

  const sharedFeePerStudent = Math.round(ASSUMED_SOLO_FIXED_FEE_INR / batchSize);
  const estimatedStudentFeeSavingsPerOrder = Math.max(
    0,
    ASSUMED_SOLO_FIXED_FEE_INR - sharedFeePerStudent,
  );
  const estimatedStudentFeeSavingsTotal =
    totalProjectedStudentOrders * estimatedStudentFeeSavingsPerOrder;

  const projectedPilotGovINR =
    totalProjectedStudentOrders * ASSUMED_AVG_DISH_SPEND_INR +
    projectedConsolidatedDrops * ASSUMED_SOLO_FIXED_FEE_INR;

  return {
    totalProjectedBatches,
    totalProjectedStudentOrders,
    projectedConsolidatedDrops,
    soloTripsAvoided,
    estimatedStudentFeeSavingsPerOrder,
    estimatedStudentFeeSavingsTotal,
    projectedPilotGovINR,
    assumptions: [
      `Assumed solo order fixed-fee baseline: ₹${ASSUMED_SOLO_FIXED_FEE_INR} (₹49 delivery + ₹10 platform + ₹15 packaging) vs. 1 consolidated batch fee split across ${batchSize} students.`,
      `Assumed average student food spend: ₹${ASSUMED_AVG_DISH_SPEND_INR} per order (before shared fees & taxes).`,
      `Window multiplier scales linearly from 2 baseline meal windows (${config.orderingWindows.length} window(s) selected) at ${Math.round(participationFactor * 100)}% target adoption.`,
      `Scenario projection only — not verified Swiggy unit economics or guaranteed discounts.`,
    ],
  };
}
