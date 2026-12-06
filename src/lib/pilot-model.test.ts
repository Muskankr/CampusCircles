import assert from "node:assert/strict";
import test from "node:test";
import { calculatePilotImpactScenario } from "./pilot-model";

test("calculatePilotImpactScenario scales consolidated drops and solo trips avoided deterministically", () => {
  const result = calculatePilotImpactScenario({
    gateId: "g1",
    pilotDurationDays: 14,
    minBatchSize: 3,
    orderingWindows: ["DINNER", "LATE_NIGHT"],
    targetBatchesPerDay: 4,
    targetParticipationPercent: 100,
    evaluationMetrics: ["batch_completion_rate"],
  });

  // 14 days * 4 batches/day * (2/2) * 1.0 = 56 batches
  assert.equal(result.totalProjectedBatches, 56);
  assert.equal(result.totalProjectedStudentOrders, 168);
  assert.equal(result.projectedConsolidatedDrops, 56);
  assert.equal(result.soloTripsAvoided, 112);
  assert.ok(result.estimatedStudentFeeSavingsPerOrder > 0);
  assert.equal(
    result.estimatedStudentFeeSavingsTotal,
    168 * result.estimatedStudentFeeSavingsPerOrder,
  );
  assert.ok(result.assumptions.length >= 4);
});
