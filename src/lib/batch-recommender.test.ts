import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyBatchReadiness,
  recommendBatches,
  suggestOrderingWindows,
} from "./batch-recommender";
import type { CircleSummaryDTO } from "./types";

const fixedNow = Date.parse("2026-12-06T15:00:00.000Z"); // 20:30 IST

function makeCircle(overrides: Partial<CircleSummaryDTO> = {}): CircleSummaryDTO {
  return {
    id: "c1",
    code: "H4BIRY",
    title: "Test Batch",
    mealType: "DINNER",
    status: "OPEN",
    orderStage: "COLLECTING",
    cutoffAt: new Date(fixedNow + 20 * 60000).toISOString(),
    minParticipants: 2,
    thresholdMet: false,
    restaurantId: "r1",
    restaurantName: "Deccan Handi Biryani",
    cuisine: "Hyderabadi",
    captainName: "Rohan",
    targetBudget: 600,
    isSample: true,
    hostelGate: {
      id: "gate-h4",
      campusName: "Sample Campus",
      hostelName: "Hostel 4",
      gateLabel: "H4 Main Porch Gate",
      landmark: "Opposite Cycle Stand",
      walkTimeMins: 2,
      isSample: true,
    },
    participantCount: 1,
    activeParticipantCount: 1,
    combinedSubtotal: 240,
    estimatedTotalFeeSavings: 0,
    estimatedSavingsPerMember: 0,
    ...overrides,
  };
}

test("classifyBatchReadiness distinguishes BELOW_TARGET, FILLING, READY, CUTOFF_ENDED, and LOCKED", () => {
  assert.equal(
    classifyBatchReadiness(makeCircle({ activeParticipantCount: 0, combinedSubtotal: 0 }), fixedNow).state,
    "BELOW_TARGET",
  );
  assert.equal(
    classifyBatchReadiness(makeCircle({ activeParticipantCount: 1, thresholdMet: false }), fixedNow).state,
    "FILLING",
  );
  assert.equal(
    classifyBatchReadiness(
      makeCircle({ activeParticipantCount: 2, thresholdMet: true, combinedSubtotal: 420, targetBudget: 600 }),
      fixedNow,
    ).state,
    "READY",
  );
  assert.equal(
    classifyBatchReadiness(
      makeCircle({ cutoffAt: new Date(fixedNow - 60000).toISOString() }),
      fixedNow,
    ).state,
    "CUTOFF_ENDED",
  );
  assert.equal(
    classifyBatchReadiness(makeCircle({ status: "LOCKED" }), fixedNow).state,
    "LOCKED",
  );
});

test("recommendBatches ranks matching gate + threshold-completing + open batch above non-matching or locked batches", () => {
  const ideal = makeCircle({
    id: "ideal",
    code: "IDEAL1",
    mealType: "DINNER",
    minParticipants: 2,
    activeParticipantCount: 1,
    combinedSubtotal: 200,
  });
  const otherGate = makeCircle({
    id: "other",
    code: "OTHR22",
    hostelGate: {
      id: "gate-h7",
      campusName: "Sample Campus",
      hostelName: "Hostel 7",
      gateLabel: "H7 South Gate",
      landmark: "Parcel Rack",
      walkTimeMins: 3,
      isSample: true,
    },
  });
  const locked = makeCircle({
    id: "locked",
    code: "LOCK99",
    status: "LOCKED",
    thresholdMet: true,
    activeParticipantCount: 3,
    combinedSubtotal: 700,
  });

  const ranked = recommendBatches([locked, otherGate, ideal], {
    preferredGateId: "gate-h4",
    preferredMealType: "DINNER",
    maxBudgetPerPerson: 250,
    nowMs: fixedNow,
  });

  assert.equal(ranked[0].circle.code, "IDEAL1");
  assert.equal(ranked[2].circle.code, "LOCK99");
  assert.ok(ranked[0].score > ranked[1].score);
  assert.ok(ranked[0].reasons.length >= 3);
  assert.ok(ranked[0].explanationSummary.includes("H4 Main Porch Gate"));
});

test("suggestOrderingWindows recommends JOIN_EXISTING when preferred gate has open batch", () => {
  const openDinner = makeCircle({ mealType: "DINNER" });
  const windows = suggestOrderingWindows([openDinner], fixedNow, "gate-h4");
  const dinner = windows.find((w) => w.mealType === "DINNER");
  const snacks = windows.find((w) => w.mealType === "SNACKS");

  assert.equal(dinner?.recommendedAction, "JOIN_EXISTING");
  assert.equal(dinner?.preferredGateOpenCount, 1);
  assert.equal(snacks?.recommendedAction, "START_NEW");
});
