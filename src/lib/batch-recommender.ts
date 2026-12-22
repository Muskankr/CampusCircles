import { MEAL_TYPE_LABELS } from "@/lib/format";
import type { CircleSummaryDTO, MealType } from "@/lib/types";

export type BatchReadinessState =
  | "BELOW_TARGET"
  | "FILLING"
  | "READY"
  | "CUTOFF_ENDED"
  | "LOCKED";

export interface BatchReadinessInfo {
  state: BatchReadinessState;
  label: string;
  description: string;
}

export interface BatchPreferenceInput {
  preferredGateId?: string | null;
  preferredMealType?: MealType | "ANY";
  maxBudgetPerPerson?: number | null;
  nowMs?: number;
}

export interface RecommendationReason {
  label: string;
  points: number;
}

export interface RecommendedBatchResult {
  circle: CircleSummaryDTO;
  score: number;
  readiness: BatchReadinessInfo;
  reasons: RecommendationReason[];
  explanationSummary: string;
}

export interface OrderingWindowSuggestion {
  mealType: MealType;
  windowLabel: string;
  openCount: number;
  preferredGateOpenCount: number;
  recommendedAction: "JOIN_EXISTING" | "START_NEW";
  reason: string;
}

const WINDOW_DEFINITIONS: Array<{
  mealType: MealType;
  windowLabel: string;
  startHour: number;
  endHour: number;
}> = [
  { mealType: "LUNCH", windowLabel: "12:30 – 13:45", startHour: 11, endHour: 15 },
  { mealType: "SNACKS", windowLabel: "17:00 – 18:30", startHour: 16, endHour: 19 },
  { mealType: "DINNER", windowLabel: "20:00 – 21:30", startHour: 19, endHour: 22 },
  { mealType: "LATE_NIGHT", windowLabel: "22:30 – 00:30", startHour: 22, endHour: 24 },
];

export function classifyBatchReadiness(
  circle: CircleSummaryDTO,
  nowMs = Date.now(),
): BatchReadinessInfo {
  if (circle.status === "LOCKED") {
    return {
      state: "LOCKED",
      label: "Locked",
      description: "Batch cart and fee splits are frozen.",
    };
  }

  if (new Date(circle.cutoffAt).getTime() <= nowMs) {
    return {
      state: "CUTOFF_ENDED",
      label: "Cutoff Reached",
      description: "Awaiting Captain extend (+15m) or lock.",
    };
  }

  if (
    circle.thresholdMet &&
    circle.combinedSubtotal >= Math.round(circle.targetBudget * 0.6)
  ) {
    return {
      state: "READY",
      label: "Ready",
      description: `Min batch met (${circle.activeParticipantCount}/${circle.minParticipants} ordering) and healthy basket size.`,
    };
  }

  if (circle.activeParticipantCount > 0) {
    const needed = Math.max(0, circle.minParticipants - circle.activeParticipantCount);
    return {
      state: "FILLING",
      label: "Filling",
      description:
        needed > 0
          ? `${needed} more ordering student(s) needed to reach min batch (${circle.activeParticipantCount}/${circle.minParticipants}).`
          : `Min participants met; filling toward ${circle.targetBudget} target.`,
    };
  }

  return {
    state: "BELOW_TARGET",
    label: "Below Target",
    description: "Waiting for the first dish to unlock shared fee splitting.",
  };
}

/**
 * Deterministic, rule-based batch scoring (0-100) with explicit reason breakdowns.
 * Not an AI/ML model: every point derives from transparent gate, meal, threshold,
 * budget, and cutoff rules.
 */
export function scoreBatchRecommendation(
  circle: CircleSummaryDTO,
  prefs: BatchPreferenceInput = {},
): RecommendedBatchResult {
  const nowMs = prefs.nowMs ?? Date.now();
  const readiness = classifyBatchReadiness(circle, nowMs);
  const reasons: RecommendationReason[] = [];
  let rawScore = 0;

  // 1. Hostel Gate Proximity (+30)
  if (prefs.preferredGateId && circle.hostelGate.id === prefs.preferredGateId) {
    rawScore += 30;
    reasons.push({
      label: `Matches your gate (${circle.hostelGate.gateLabel})`,
      points: 30,
    });
  } else if (!prefs.preferredGateId) {
    rawScore += 10;
    reasons.push({
      label: `Drop at ${circle.hostelGate.gateLabel}`,
      points: 10,
    });
  }

  // 2. Meal-Window Preference (+20)
  if (prefs.preferredMealType && prefs.preferredMealType !== "ANY") {
    if (circle.mealType === prefs.preferredMealType) {
      rawScore += 20;
      reasons.push({
        label: `Matches ${MEAL_TYPE_LABELS[circle.mealType]}`,
        points: 20,
      });
    }
  } else {
    rawScore += 10;
    reasons.push({
      label: `${MEAL_TYPE_LABELS[circle.mealType]} window`,
      points: 10,
    });
  }

  // 3. Threshold & Participation Momentum (+25)
  const remainingToThreshold = Math.max(
    0,
    circle.minParticipants - circle.activeParticipantCount,
  );
  if (remainingToThreshold === 1 && circle.status === "OPEN") {
    rawScore += 25;
    reasons.push({
      label: "Your order completes the min batch threshold",
      points: 25,
    });
  } else if (circle.thresholdMet) {
    rawScore += 22;
    reasons.push({
      label: `Min batch met (${circle.activeParticipantCount}/${circle.minParticipants} ordering)`,
      points: 22,
    });
  } else if (circle.activeParticipantCount > 0) {
    rawScore += 14;
    reasons.push({
      label: `${circle.activeParticipantCount} student(s) already ordering`,
      points: 14,
    });
  } else {
    rawScore += 5;
    reasons.push({
      label: "New batch waiting for first item",
      points: 5,
    });
  }

  // 4. Budget Compatibility (+15)
  const estPerPersonSpend =
    circle.activeParticipantCount > 0
      ? Math.round(circle.combinedSubtotal / circle.activeParticipantCount)
      : Math.round(circle.targetBudget / Math.max(2, circle.minParticipants));

  if (prefs.maxBudgetPerPerson && prefs.maxBudgetPerPerson > 0) {
    if (estPerPersonSpend <= prefs.maxBudgetPerPerson) {
      rawScore += 15;
      reasons.push({
        label: `Avg spend ~₹${estPerPersonSpend} fits ≤₹${prefs.maxBudgetPerPerson} budget`,
        points: 15,
      });
    } else {
      rawScore += 3;
      reasons.push({
        label: `Avg spend ~₹${estPerPersonSpend} above ₹${prefs.maxBudgetPerPerson} filter`,
        points: 3,
      });
    }
  } else {
    rawScore += 10;
    reasons.push({
      label: `Typical basket ~₹${estPerPersonSpend}/person`,
      points: 10,
    });
  }

  // 5. Cutoff Urgency / Lifecycle Eligibility (+10 / -45)
  const minsLeft = Math.round(
    (new Date(circle.cutoffAt).getTime() - nowMs) / 60000,
  );
  if (readiness.state === "LOCKED" || readiness.state === "CUTOFF_ENDED") {
    rawScore -= 45;
    reasons.push({
      label:
        readiness.state === "LOCKED"
          ? "Already locked for pickup"
          : "Cutoff window reached",
      points: -45,
    });
  } else if (minsLeft <= 35) {
    rawScore += 10;
    reasons.push({
      label: `Closing soon (${Math.max(1, minsLeft)}m left)`,
      points: 10,
    });
  } else {
    rawScore += 6;
    reasons.push({
      label: `${minsLeft}m left to join`,
      points: 6,
    });
  }

  const score = Math.max(0, Math.min(100, rawScore));
  const positiveReasons = reasons.filter((r) => r.points > 0).slice(0, 2);
  const explanationSummary =
    readiness.state === "LOCKED" || readiness.state === "CUTOFF_ENDED"
      ? readiness.description
      : positiveReasons.map((r) => r.label).join(" • ");

  return {
    circle,
    score,
    readiness,
    reasons,
    explanationSummary,
  };
}

export function recommendBatches(
  circles: CircleSummaryDTO[],
  prefs: BatchPreferenceInput = {},
): RecommendedBatchResult[] {
  return circles
    .map((circle) => scoreBatchRecommendation(circle, prefs))
    .sort((a, b) => b.score - a.score || a.circle.cutoffAt.localeCompare(b.circle.cutoffAt));
}


export function suggestOrderingWindows(
  circles: CircleSummaryDTO[],
  nowMs = Date.now(),
  preferredGateId?: string | null,
): OrderingWindowSuggestion[] {
  const hour = new Date(nowMs).getHours();

  return WINDOW_DEFINITIONS.map((win): OrderingWindowSuggestion => {
    const openInWindow = circles.filter(
      (c) =>
        c.status === "OPEN" &&
        c.mealType === win.mealType &&
        new Date(c.cutoffAt).getTime() > nowMs,
    );

    const preferredOpen = preferredGateId
      ? openInWindow.filter((c) => c.hostelGate.id === preferredGateId)
      : openInWindow;

    const isCurrentOrUpcoming =
      (hour >= win.startHour - 1 && hour <= win.endHour) ||
      (win.mealType === "LATE_NIGHT" && (hour >= 21 || hour < 2));

    let reason: string;

    if (preferredOpen.length > 0) {
      reason = `${preferredOpen.length} active open batch(es) at your selected gate right now.`;
    } else if (openInWindow.length > 0) {
      reason = `${openInWindow.length} open batch(es) across campus; none at your selected gate yet.`;
    } else if (isCurrentOrUpcoming) {
      reason =
        "Peak campus window approaching with zero open batches—ideal time to start one.";
    } else {
      reason =
        "Scheduled campus batching window based on hostel meal cadence.";
    }

    return {
      mealType: win.mealType,
      windowLabel: win.windowLabel,
      openCount: openInWindow.length,
      preferredGateOpenCount: preferredOpen.length,
      recommendedAction:
        preferredOpen.length > 0 ? "JOIN_EXISTING" : "START_NEW",
      reason,
    };
  }).sort(
    (a, b) =>
      b.preferredGateOpenCount - a.preferredGateOpenCount ||
      b.openCount - a.openCount,
  );
}
