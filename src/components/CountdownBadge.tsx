"use client";

import { useSyncExternalStore } from "react";
import { Clock } from "lucide-react";
import { getCountdownParts } from "@/lib/format";

let sharedNow = Date.now();
const listeners = new Set<() => void>();
let intervalStarted = false;

function subscribeClock(listener: () => void) {
  listeners.add(listener);
  if (!intervalStarted && typeof window !== "undefined") {
    intervalStarted = true;
    window.setInterval(() => {
      sharedNow = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return sharedNow;
}

function getServerSnapshot() {
  return null;
}

export function CountdownBadge({
  cutoffAt,
  status,
}: {
  cutoffAt: string;
  status: "OPEN" | "LOCKED";
}) {
  const nowMs = useSyncExternalStore(
    subscribeClock,
    getSnapshot,
    getServerSnapshot,
  );

  if (status === "LOCKED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#334155]">
        <Clock className="h-3.5 w-3.5" />
        Locked by Captain
      </span>
    );
  }

  if (nowMs === null) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FAD6B8] bg-[#FFF3E8] px-2.5 py-1 text-xs font-semibold text-[#C85A05] tabular-nums">
        <Clock className="h-3.5 w-3.5" />
        Timer active
      </span>
    );
  }

  const { expired, label, urgent } = getCountdownParts(cutoffAt, nowMs);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums ${
        expired
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : urgent
            ? "border-orange-300 bg-[#FFF3E8] text-[#C85A05]"
            : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      <Clock className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}
