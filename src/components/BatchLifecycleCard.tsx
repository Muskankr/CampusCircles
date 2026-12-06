"use client";

import { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChefHat,
  Copy,
  Lock,
  MapPin,
  PackageCheck,
  Radio,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { formatINR } from "@/lib/format";
import type { CircleDetailDTO, OrderLifecycleStage } from "@/lib/types";

interface BatchLifecycleCardProps {
  circle: CircleDetailDTO;
  isCaptain: boolean;
  busyAction: string | null;
  onAdvanceStage: (stage: Exclude<OrderLifecycleStage, "COLLECTING">) => Promise<void>;
  onTogglePickedUp: (memberId: string, nextPickedUp: boolean) => Promise<void>;
}

const STAGES: Array<{
  key: OrderLifecycleStage;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof ShoppingBag;
}> = [
  {
    key: "COLLECTING",
    label: "Collecting Items",
    shortLabel: "Collecting",
    description: "Hostelmates are adding dishes before the cutoff timer.",
    icon: ShoppingBag,
  },
  {
    key: "BATCH_LOCKED",
    label: "Batch Locked",
    shortLabel: "Locked",
    description: "Cart and individual fee shares are frozen for checkout.",
    icon: Lock,
  },
  {
    key: "SIMULATED_SYNCED",
    label: "Synced (Simulated)",
    shortLabel: "Synced",
    description: "Manifest ready for Captain checkout (real order placement disabled).",
    icon: Radio,
  },
  {
    key: "PREPARING",
    label: "Preparing (Sim)",
    shortLabel: "Preparing",
    description: "Restaurant kitchen preparing the consolidated hostel batch.",
    icon: ChefHat,
  },
  {
    key: "OUT_FOR_DELIVERY",
    label: "Out for Drop (Sim)",
    shortLabel: "En Route",
    description: "Single rider heading to your designated hostel gate.",
    icon: Truck,
  },
  {
    key: "AT_GATE",
    label: "At Hostel Gate (Sim)",
    shortLabel: "At Gate",
    description: "Arrived at drop landmark. Hostelmates can mark pickup below.",
    icon: MapPin,
  },
  {
    key: "COMPLETED",
    label: "Batch Collected",
    shortLabel: "Collected",
    description: "All bags distributed at the gate and splits reconciled.",
    icon: PackageCheck,
  },
];

export function BatchLifecycleCard({
  circle,
  isCaptain,
  busyAction,
  onAdvanceStage,
  onTogglePickedUp,
}: BatchLifecycleCardProps) {
  const [copiedManifest, setCopiedManifest] = useState(false);

  const isLocked = circle.status === "LOCKED";
  const currentIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.key === circle.orderStage),
  );
  const nextStage =
    isLocked && currentIdx < STAGES.length - 1 ? STAGES[currentIdx + 1] : null;

  const orderingSplits = circle.totals.memberSplits.filter((m) => m.itemSubtotal > 0);
  const pickedUpCount = orderingSplits.filter((m) => m.pickedUp).length;
  const captainMember = circle.members.find((m) => m.role === "CAPTAIN");

  async function handleCopyManifest() {
    const lines = [
      `Campus Circles Drop Manifest [${circle.code}]`,
      `${circle.title} — ${circle.restaurantName}`,
      `Gate: ${circle.hostelGate.gateLabel} (${circle.hostelGate.hostelName})`,
      `Landmark: ${circle.hostelGate.landmark}`,
      `Stage: ${STAGES[currentIdx]?.label ?? circle.orderStage}`,
      ...(captainMember?.upiHandle ? [`Captain UPI: ${captainMember.upiHandle}`] : []),
      "",
      ...orderingSplits.map(
        (m) =>
          `- ${m.displayName} (${m.roomNumber}): ${formatINR(m.totalPayable)} [${m.settled ? "Paid" : "Pending"}${isLocked ? `, ${m.pickedUp ? "Picked Up" : "At Gate Pending"}` : ""}]`,
      ),
      "",
      `Combined Total (Simulated): ${formatINR(circle.totals.grandTotal)}`,
    ];

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedManifest(true);
      setTimeout(() => setCopiedManifest(false), 2000);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  }

  return (
    <Card className="mt-5">
      <CardHeader
        title="Batch Lifecycle & Gate Pickup Coordination"
        subtitle="Track consolidated batch readiness, simulated order progression, and hostel-gate handoff"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={isLocked ? "slate" : "orange"}>
              {STAGES[currentIdx]?.label ?? circle.orderStage}
            </Badge>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCopyManifest}
            >
              {copiedManifest ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied Summary
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Gate Summary
                </>
              )}
            </Button>
          </div>
        }
      />

      <div className="space-y-5 p-5">
        {/* 7-Step Lifecycle Stepper */}
        <div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isDone = idx < currentIdx;
              const isCurrent = idx === currentIdx;
              const canJump =
                isCaptain && isLocked && stage.key !== "COLLECTING" && !isCurrent;

              return (
                <button
                  key={stage.key}
                  type="button"
                  disabled={!canJump || busyAction === `stage:${stage.key}`}
                  onClick={() => {
                    if (canJump && stage.key !== "COLLECTING") {
                      onAdvanceStage(stage.key);
                    }
                  }}
                  title={
                    canJump
                      ? `Jump simulated stage to ${stage.label}`
                      : stage.description
                  }
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                    isCurrent
                      ? "border-[#FC8019] bg-[#FFF3E8] ring-2 ring-[#FC8019]/20"
                      : isDone
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                        : "border-[#E7DFD4] bg-[#FAF8F5] text-[#6B645C]"
                  } ${canJump ? "cursor-pointer hover:border-[#FC8019]/60" : "cursor-default"}`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        isCurrent
                          ? "text-[#C85A05]"
                          : isDone
                            ? "text-emerald-600"
                            : "text-[#8A8178]"
                      }`}
                    />
                    <span className="text-[10px] font-bold tabular-nums opacity-70">
                      {idx + 1}/7
                    </span>
                  </div>
                  <span
                    className={`mt-1.5 text-[11px] font-bold leading-tight ${
                      isCurrent
                        ? "text-[#1C1917]"
                        : isDone
                          ? "text-emerald-900"
                          : "text-[#575049]"
                    }`}
                  >
                    {stage.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col gap-3 rounded-xl border border-[#EFE9DF] bg-[#FAF8F5] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs">
              <p className="font-bold text-[#1C1917]">
                {STAGES[currentIdx]?.label}
              </p>
              <p className="mt-0.5 text-[#575049]">
                {STAGES[currentIdx]?.description}
              </p>
            </div>

            {isLocked && isCaptain && nextStage && nextStage.key !== "COLLECTING" && (
              <Button
                type="button"
                size="sm"
                variant="primary"
                loading={busyAction === `stage:${nextStage.key}`}
                onClick={() => {
                  if (nextStage.key !== "COLLECTING") {
                    onAdvanceStage(nextStage.key);
                  }
                }}
              >
                Advance to {nextStage.shortLabel}
              </Button>
            )}
          </div>
        </div>

        {/* Gate Drop Point + Pickup Checklist */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-[#E7DFD4] bg-[#FAF8F5] p-4 lg:col-span-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B645C]">
              Consolidated Drop Point
            </p>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold text-[#1C1917]">
              <MapPin className="h-4 w-4 shrink-0 text-[#FC8019]" />
              {circle.hostelGate.gateLabel}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[#575049]">
              {circle.hostelGate.hostelName}
            </p>
            <p className="mt-1 text-xs text-[#6B645C]">
              {circle.hostelGate.landmark} • ~{circle.hostelGate.walkTimeMins} min walk
            </p>

            {captainMember?.upiHandle && (
              <div className="mt-3 rounded-lg border border-[#E7DFD4] bg-white px-3 py-2 text-xs">
                <span className="text-[#6B645C]">Captain UPI for split settlement: </span>
                <span className="font-mono font-bold text-[#1C1917]">
                  {captainMember.upiHandle}
                </span>
              </div>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-[#78716C]">
              Prototype disclaimer: Lifecycle steps after Batch Locked are simulated locally
              to demonstrate gate handoff—no live Swiggy order or payment is executed.
            </p>
          </div>

          <div className="rounded-xl border border-[#E7DFD4] bg-white p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                  Hostel Gate Pickup Checklist
                </p>
                <p className="mt-0.5 text-xs text-[#575049]">
                  {isLocked
                    ? `${pickedUpCount}/${orderingSplits.length} ordering student(s) marked picked up`
                    : "Lock the circle once ordering closes to enable gate pickup handoff."}
                </p>
              </div>
              {isLocked && orderingSplits.length > 0 && (
                <Badge
                  tone={pickedUpCount === orderingSplits.length ? "green" : "amber"}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {pickedUpCount}/{orderingSplits.length} Picked Up
                </Badge>
              )}
            </div>

            {orderingSplits.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-[#DFD5C8] bg-[#FAF8F5] p-4 text-center text-xs text-[#6B645C]">
                Add dishes to generate the participant pickup manifest.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#F0EAE0]">
                {orderingSplits.map((split) => (
                  <li
                    key={split.memberId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1C1917]">
                        {split.displayName}{" "}
                        <span className="font-normal text-[#6B645C]">
                          ({split.roomNumber})
                        </span>
                      </p>
                      <p className="text-[11px] text-[#6B645C] tabular-nums">
                        {split.itemCount} item(s) • Share {formatINR(split.totalPayable)} •{" "}
                        {split.settled ? "Split Paid" : "Split Pending"}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!isLocked || busyAction === `pickup:${split.memberId}`}
                      onClick={() => onTogglePickedUp(split.memberId, !split.pickedUp)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                        !isLocked
                          ? "border-[#E7DFD4] bg-[#FAF8F5] text-[#9C9288] cursor-not-allowed"
                          : split.pickedUp
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800 cursor-pointer hover:bg-emerald-100"
                            : "border-[#DFD5C8] bg-white text-[#1C1917] cursor-pointer hover:bg-[#FAF8F5]"
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {split.pickedUp ? "Picked Up" : "Mark Picked Up"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
