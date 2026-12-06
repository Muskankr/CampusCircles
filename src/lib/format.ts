import type { MealType } from "./types";

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  LUNCH: "Lunch Drop",
  SNACKS: "Evening Snacks",
  DINNER: "Dinner Batch",
  LATE_NIGHT: "Late-Night Run",
};

export function getCountdownParts(cutoffIso: string, nowMs = Date.now()): {
  expired: boolean;
  label: string;
  urgent: boolean;
} {
  const diffMs = new Date(cutoffIso).getTime() - nowMs;
  if (diffMs <= 0) {
    return { expired: true, label: "Cutoff reached", urgent: false };
  }

  const totalSecs = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  if (hours > 0) {
    return {
      expired: false,
      label: `${hours}h ${mins}m left`,
      urgent: false,
    };
  }

  return {
    expired: false,
    label: `${mins}m ${String(secs).padStart(2, "0")}s left`,
    urgent: mins < 10,
  };
}
