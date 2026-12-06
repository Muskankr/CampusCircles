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
  QrCode,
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
  activeMemberId: string;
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
    description: "Cart, pickup tokens, and individual fee shares are frozen.",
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
    label: "Ready for Pickup (Sim)",
    shortLabel: "At Gate",
    description: "Batch arrived at drop landmark. Verify your pickup token below.",
    icon: MapPin,
  },
  {
    key: "COMPLETED",
    label: "Pickup Completed",
    shortLabel: "Collected",
    description: "All bags distributed at the gate and splits reconciled.",
    icon: PackageCheck,
  },
];

export function BatchLifecycleCard({
  circle,
  activeMemberId,
  isCaptain,
  busyAction,
  onAdvanceStage,
  onTogglePickedUp,
}: BatchLifecycleCardProps) {
  const [copiedManifest, setCopiedManifest] = useState(false);
  const [viewMode, setViewMode] = useState<"AUTO" | "PARTICIPANT" | "CAPTAIN">("AUTO");

  const effectiveView =
    viewMode === "AUTO" ? (isCaptain ? "CAPTAIN" : "PARTICIPANT") : viewMode;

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
  const activeSplit =
    circle.totals.memberSplits.find((m) => m.memberId === activeMemberId) ?? null;
  const activeMemberItems = circle.items.filter((i) => i.memberId === activeMemberId);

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
          `- [${m.pickupToken}] ${m.displayName} (${m.roomNumber}): ${formatINR(m.totalPayable)} [${m.settled ? "Paid" : "Pending"}${isLocked ? `, ${m.pickedUp ? "Picked Up" : "At Gate Pending"}` : ""}]`,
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
        title="Smart Pickup Coordination & Simulated Lifecycle"
        subtitle="Participant pickup tokens, gate handoff instructions, and simulated batch tracking"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={circle.orderStage === "AT_GATE" ? "green" : isLocked ? "slate" : "orange"}>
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
                  Copied Manifest
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Gate Manifest
                </>
              )}
            </Button>
          </div>
        }
      />

      <div className="space-y-5 p-5">
        {/* 7-Step Lifecycle Stepper */}
        <div>
          <div className="mb-2 flex items-center justify-between text-[11px] text-[#6B645C]">
            <span className="font-bold uppercase tracking-wider">
              Simulated Order Progression (No Live Swiggy Tracking)
            </span>
            <span className="font-mono font-semibold">
              {currentIdx + 1} / {STAGES.length}
            </span>
          </div>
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

        {/* Captain vs Participant View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EAE0] pt-4">
          <div className="inline-flex rounded-xl border border-[#E7DFD4] bg-[#FAF8F5] p-1">
            <button
              type="button"
              onClick={() => setViewMode("PARTICIPANT")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                effectiveView === "PARTICIPANT"
                  ? "bg-[#1C1917] text-white"
                  : "text-[#575049] hover:text-[#1C1917]"
              }`}
            >
              Participant Pickup Pass
            </button>
            <button
              type="button"
              onClick={() => setViewMode("CAPTAIN")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                effectiveView === "CAPTAIN"
                  ? "bg-[#1C1917] text-white"
                  : "text-[#575049] hover:text-[#1C1917]"
              }`}
            >
              Captain Gate Manifest
            </button>
          </div>
          <span className="text-[11px] text-[#6B645C]">
            Viewing as:{" "}
            <strong className="text-[#1C1917]">
              {activeSplit?.displayName ?? "Guest"}
            </strong>{" "}
            ({effectiveView === "CAPTAIN" ? "Coordinator view" : "Student pickup pass"})
          </span>
        </div>

        {/* Gate Drop Point + Active Pickup View */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-[#E7DFD4] bg-[#FAF8F5] p-4 lg:col-span-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B645C]">
              Gate Drop &amp; Pickup Instructions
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

            <ol className="mt-3 space-y-1.5 border-t border-[#E7DFD4] pt-3 text-[11px] text-[#575049]">
              <li>1. Wait until stage reaches <strong>Ready for Pickup (At Gate)</strong>.</li>
              <li>2. Show your personal <strong>Pickup Token</strong> to Captain {circle.captainName}.</li>
              <li>3. Confirm your dish count &amp; mark <strong>Picked Up</strong> below.</li>
            </ol>

            {captainMember?.upiHandle && (
              <div className="mt-3 rounded-lg border border-[#E7DFD4] bg-white px-3 py-2 text-xs">
                <span className="text-[#6B645C]">Captain UPI for split settlement: </span>
                <span className="font-mono font-bold text-[#1C1917]">
                  {captainMember.upiHandle}
                </span>
              </div>
            )}

            <p className="mt-3 text-[11px] leading-relaxed text-[#78716C]">
              Simulated tracking disclaimer: Post-lock kitchen and rider stages are local
              demo states—no live Swiggy rider GPS or order placement is connected.
            </p>
          </div>

          <div className="rounded-xl border border-[#E7DFD4] bg-white p-4 lg:col-span-7">
            {effectiveView === "PARTICIPANT" && activeSplit ? (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                      Your Personal Pickup Token
                    </p>
                    <div className="mt-2 inline-flex items-center gap-2.5 rounded-2xl border-2 border-[#FC8019] bg-[#FFF3E8] px-4 py-2.5">
                      <QrCode className="h-5 w-5 text-[#C85A05]" />
                      <span className="font-mono text-xl font-extrabold tracking-widest text-[#1C1917]">
                        {activeSplit.pickupToken}
                      </span>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-[11px] text-[#6B645C]">Your Share</p>
                    <p className="text-lg font-extrabold text-[#1C1917]">
                      {formatINR(activeSplit.totalPayable)}
                    </p>
                    <Badge tone={activeSplit.settled ? "green" : "amber"}>
                      {activeSplit.settled ? "Split Paid" : "Split Pending"}
                    </Badge>
                  </div>
                </div>

                {activeMemberItems.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-dashed border-[#DFD5C8] bg-[#FAF8F5] p-4 text-xs text-[#6B645C]">
                    You haven&apos;t added any items to this circle yet, so no bag is assigned to token {activeSplit.pickupToken}.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    <ul className="space-y-1.5 rounded-xl bg-[#FAF8F5] p-3 text-xs">
                      {activeMemberItems.map((item) => (
                        <li key={item.id} className="flex justify-between gap-2">
                          <span className="font-medium text-[#1C1917]">
                            {item.quantity}x {item.itemName}
                          </span>
                          <span className="font-semibold text-[#1C1917] tabular-nums">
                            {formatINR(item.unitPrice * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-[#575049]">
                        {circle.orderStage === "AT_GATE"
                          ? "Bag is ready at the gate!"
                          : isLocked
                            ? "Batch locked—pickup unlocks when rider reaches gate."
                            : "Lock the circle once cutoff closes to activate gate pickup."}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant={activeSplit.pickedUp ? "outline" : "primary"}
                        disabled={!isLocked || busyAction === `pickup:${activeSplit.memberId}`}
                        loading={busyAction === `pickup:${activeSplit.memberId}`}
                        onClick={() =>
                          onTogglePickedUp(activeSplit.memberId, !activeSplit.pickedUp)
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {activeSplit.pickedUp ? "Picked Up ✓" : "Confirm My Pickup"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                      Hostel Gate Pickup Manifest
                    </p>
                    <p className="mt-0.5 text-xs text-[#575049]">
                      {isLocked
                        ? `${pickedUpCount}/${orderingSplits.length} ordering student(s) marked picked up`
                        : "Lock the circle once ordering closes to freeze tokens and handoff."}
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
                    Add dishes to generate participant pickup tokens.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[#F0EAE0]">
                    {orderingSplits.map((split) => (
                      <li
                        key={split.memberId}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="shrink-0 rounded-lg border border-[#FAD6B8] bg-[#FFF3E8] px-2 py-1 font-mono text-[11px] font-extrabold text-[#C85A05]">
                            {split.pickupToken}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1C1917]">
                              {split.displayName}{" "}
                              <span className="font-normal text-[#6B645C]">
                                ({split.roomNumber})
                              </span>
                            </p>
                            <p className="text-[11px] text-[#6B645C] tabular-nums">
                              {split.itemCount} item(s) • Share {formatINR(split.totalPayable)} •{" "}
                              {split.settled ? "Paid" : "Pending"}
                            </p>
                          </div>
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
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
