"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  Lock,
  LogOut,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  Utensils,
} from "lucide-react";
import { BatchLifecycleCard } from "@/components/BatchLifecycleCard";
import { CountdownBadge } from "@/components/CountdownBadge";
import { Badge, VegIndicator } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { formatINR, MEAL_TYPE_LABELS } from "@/lib/format";
import { useNowMs } from "@/lib/use-now";
import type {
  CircleDetailDTO,
  DemoRestaurant,
  OrderLifecycleStage,
} from "@/lib/types";

interface CircleRoomClientProps {
  initialCircle: CircleDetailDTO;
  restaurant: DemoRestaurant | null;
  justCreated?: boolean;
}

function subscribeStorage(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("cc-member-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("cc-member-change", callback);
  };
}

export function CircleRoomClient({
  initialCircle,
  restaurant,
  justCreated = false,
}: CircleRoomClientProps) {
  const [circle, setCircle] = useState<CircleDetailDTO>(initialCircle);
  const [copied, setCopied] = useState(false);
  const [vegOnly, setVegOnly] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
  const [itemNote, setItemNote] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const nowMs = useNowMs();

  // Join form state
  const [joinName, setJoinName] = useState("");
  const [joinRoom, setJoinRoom] = useState("");
  const [joinUpi, setJoinUpi] = useState("");
  const [showJoinForm, setShowJoinForm] = useState(false);

  const storageKey = `cc_member_${circle.code}`;
  const storedMemberId = useSyncExternalStore(
    subscribeStorage,
    () => (typeof window !== "undefined" ? window.localStorage.getItem(storageKey) : null),
    () => null,
  );

  const activeMemberId = useMemo(() => {
    if (storedMemberId && circle.members.some((m) => m.id === storedMemberId)) {
      return storedMemberId;
    }
    const captain = circle.members.find((m) => m.role === "CAPTAIN") ?? circle.members[0];
    return captain?.id ?? "";
  }, [storedMemberId, circle.members]);

  // Light background refresh every 6s so multi-tab demos stay synced
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/circles/${circle.code}`);
        if (res.ok) {
          const data = await res.json();
          if (data.circle) setCircle(data.circle);
        }
      } catch {
        // Silent background sync retry on next interval
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [circle.code]);

  const activeMember = useMemo(
    () => circle.members.find((m) => m.id === activeMemberId) ?? null,
    [circle.members, activeMemberId],
  );

  const isCaptain = activeMember?.role === "CAPTAIN";
  const isLocked = circle.status === "LOCKED";
  const cutoffExpired =
    circle.status === "OPEN" &&
    nowMs !== null &&
    new Date(circle.cutoffAt).getTime() <= nowMs;
  const editsBlocked = isLocked || cutoffExpired;

  function showSuccess(message: string) {
    setBannerSuccess(message);
    window.setTimeout(() => {
      setBannerSuccess((prev) => (prev === message ? null : prev));
    }, 4000);
  }

  const filteredMenu = useMemo(() => {
    if (!restaurant) return [];
    const q = menuQuery.trim().toLowerCase();
    return restaurant.menu.filter((item) => {
      if (vegOnly && !item.isVeg) return false;
      if (q) {
        const hay = `${item.name} ${item.category} ${item.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [restaurant, vegOnly, menuQuery]);

  const activeMemberItemsMap = useMemo(() => {
    const map = new Map<string, { itemId: string; quantity: number }>();
    for (const item of circle.items) {
      if (item.memberId === activeMemberId) {
        map.set(item.menuItemId, { itemId: item.id, quantity: item.quantity });
      }
    }
    return map;
  }, [circle.items, activeMemberId]);

  function selectActiveMember(memberId: string) {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(`cc_member_${circle.code}`, memberId);
      window.dispatchEvent(new Event("cc-member-change"));
    }
  }

  async function handleCopyInvite() {
    const shareText = `${window.location.origin}/c/${circle.code}`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setBannerError(`Share code: ${circle.code}`);
    }
  }

  async function handleJoinCircle(e: React.FormEvent) {
    e.preventDefault();
    setBannerError(null);
    if (joinName.trim().length < 2 || joinRoom.trim().length < 1) {
      setBannerError("Enter your name and room number to join.");
      return;
    }

    setBusyAction("join");
    try {
      const res = await fetch(`/api/circles/${circle.code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: joinName.trim(),
          roomNumber: joinRoom.trim(),
          upiHandle: joinUpi.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to join circle.");
        return;
      }
      setCircle(data.circle);
      selectActiveMember(data.memberId);
      setJoinName("");
      setJoinRoom("");
      setJoinUpi("");
      setShowJoinForm(false);
      showSuccess(
        data.rejoined
          ? "Welcome back! Switched to your existing circle profile."
          : "Joined the circle! You can now add dishes under your name.",
      );
    } catch {
      setBannerError("Network error while joining circle.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRefresh() {
    setBusyAction("refresh");
    setBannerError(null);
    try {
      const res = await fetch(`/api/circles/${circle.code}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to refresh circle.");
        return;
      }
      if (data.circle) setCircle(data.circle);
    } catch {
      setBannerError("Network error while refreshing circle.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAddMenuItem(menuItemId: string) {
    if (!activeMember || editsBlocked) return;
    setBannerError(null);
    setBusyAction(`add:${menuItemId}`);
    try {
      const res = await fetch(`/api/circles/${circle.code}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: activeMember.id,
          menuItemId,
          quantity: 1,
          notes: itemNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to add item.");
        return;
      }
      setCircle(data.circle);
      if (itemNote.trim()) setItemNote("");
    } catch {
      setBannerError("Network error while adding item.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUpdateQuantity(cartItemId: string, quantity: number) {
    if (!activeMember || editsBlocked) return;
    setBannerError(null);
    setBusyAction(`qty:${cartItemId}`);
    try {
      const res = await fetch(`/api/circles/${circle.code}/items/${cartItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity,
          actorMemberId: activeMember.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to update quantity.");
        return;
      }
      setCircle(data.circle);
    } catch {
      setBannerError("Network error while updating item.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteItem(cartItemId: string) {
    if (!activeMember || editsBlocked) return;
    setBannerError(null);
    setBusyAction(`del:${cartItemId}`);
    try {
      const res = await fetch(`/api/circles/${circle.code}/items/${cartItemId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          actorMemberId: activeMember.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to remove item.");
        return;
      }
      setCircle(data.circle);
    } catch {
      setBannerError("Network error while removing item.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleToggleLock(
    action: "LOCK" | "REOPEN" | "EXTEND",
    extendMinutes = 15,
  ) {
    if (!activeMember) return;
    setBannerError(null);
    setBusyAction(`lock:${action}`);
    try {
      const res = await fetch(`/api/circles/${circle.code}/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          memberId: activeMember.id,
          ...(action === "EXTEND" ? { extendMinutes } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to update lock state.");
        return;
      }
      setCircle(data.circle);
      if (action === "LOCK") {
        showSuccess("Batch locked! Fee splits are frozen and gate pickup is ready.");
      } else if (action === "EXTEND") {
        showSuccess(`Cutoff extended by +${extendMinutes} minutes.`);
      } else {
        showSuccess("Circle reopened for item additions.");
      }
    } catch {
      setBannerError("Network error while updating circle status.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAdvanceStage(
    stage: Exclude<OrderLifecycleStage, "COLLECTING">,
  ) {
    if (!activeMember) return;
    setBannerError(null);
    setBusyAction(`stage:${stage}`);
    try {
      const res = await fetch(`/api/circles/${circle.code}/lifecycle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: activeMember.id,
          stage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to update lifecycle stage.");
        return;
      }
      setCircle(data.circle);
      showSuccess("Updated simulated batch stage.");
    } catch {
      setBannerError("Network error while updating batch stage.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleToggleSettled(memberId: string, nextSettled: boolean) {
    setBannerError(null);
    setBusyAction(`settle:${memberId}`);
    try {
      const res = await fetch(`/api/circles/${circle.code}/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settled: nextSettled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to update settlement status.");
        return;
      }
      setCircle(data.circle);
    } catch {
      setBannerError("Network error while updating settlement.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleTogglePickedUp(memberId: string, nextPickedUp: boolean) {
    setBannerError(null);
    setBusyAction(`pickup:${memberId}`);
    try {
      const res = await fetch(`/api/circles/${circle.code}/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pickedUp: nextPickedUp }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to update pickup status.");
        return;
      }
      setCircle(data.circle);
    } catch {
      setBannerError("Network error while updating pickup status.");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleLeaveCircle(memberId: string, memberName: string) {
    if (!activeMember || editsBlocked) return;
    setBannerError(null);
    setBusyAction(`leave:${memberId}`);
    try {
      const res = await fetch(`/api/circles/${circle.code}/members/${memberId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actorMemberId: activeMember.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerError(data.error ?? "Unable to leave circle.");
        return;
      }
      setCircle(data.circle);
      if (typeof window !== "undefined" && activeMember.id === memberId) {
        window.localStorage.removeItem(storageKey);
        window.dispatchEvent(new Event("cc-member-change"));
      }
      showSuccess(`${memberName} left the circle and their items were removed.`);
    } catch {
      setBannerError("Network error while leaving circle.");
    } finally {
      setBusyAction(null);
    }
  }

  const { totals } = circle;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Back Link + Created Confirmation */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#575049] hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Campus Circles
        </Link>

        {justCreated && (
          <Badge tone="green">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Circle created! Share code {circle.code} with your hostelmates.
          </Badge>
        )}
      </div>

      {/* Circle Header & Co-op Savings Bar */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="orange">{MEAL_TYPE_LABELS[circle.mealType]}</Badge>
              <CountdownBadge cutoffAt={circle.cutoffAt} status={circle.status} />
              {circle.isSample && <Badge tone="neutral">Sample Batch</Badge>}
              {isLocked && (
                <Badge tone="slate">
                  <Lock className="h-3 w-3" />
                  Locked — Ready for Consolidated Checkout
                </Badge>
              )}
              <Badge tone={totals.thresholdMet ? "green" : "amber"}>
                <CheckCircle2 className="h-3 w-3" />
                {totals.thresholdMet
                  ? `Min batch met (${totals.activeMemberCount}/${totals.minParticipants})`
                  : `${totals.activeMemberCount}/${totals.minParticipants} ordering to hit min batch`}
              </Badge>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
              {circle.title}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#575049] sm:text-sm">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1C1917]">
                <Utensils className="h-4 w-4 text-[#FC8019]" />
                {circle.restaurantName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#FC8019]" />
                {circle.hostelGate.gateLabel} ({circle.hostelGate.hostelName})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#6B645C]" />
                Captain: <strong className="text-[#1C1917]">{circle.captainName}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl border border-[#DFD5C8] bg-[#FAF8F5] px-3 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B645C]">
                Code
              </span>
              <span className="font-mono text-sm font-extrabold tracking-widest text-[#1C1917]">
                {circle.code}
              </span>
            </div>
            <Button
              variant="ghost"
              size="md"
              loading={busyAction === "refresh"}
              onClick={handleRefresh}
              title="Sync latest circle items and splits"
            >
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">Sync</span>
            </Button>
            <Button variant="outline" size="md" onClick={handleCopyInvite}>
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Copied Link
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Share Invite
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Co-op Savings Bar */}
        <div className="mt-5 rounded-2xl border border-[#F5D8BC] bg-[#FFF8F1] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C85A05]">
                <Sparkles className="h-4 w-4" />
                Co-op Savings Bar (Estimated Shared-Fee Math)
              </div>
              <p className="mt-1 text-sm font-semibold text-[#1C1917]">
                {totals.activeMemberCount > 1 ? (
                  <>
                    {totals.activeMemberCount} ordering members split{" "}
                    <span className="tabular-nums">{formatINR(totals.sharedFeesTotal)}</span>{" "}
                    fixed fees →{" "}
                    <span className="text-emerald-700 tabular-nums">
                      est. {formatINR(totals.estimatedTotalFeeSavings)} saved vs.{" "}
                      {totals.activeMemberCount} solo orders
                    </span>
                  </>
                ) : (
                  <>
                    Add items from 2+ hostelmates to split the{" "}
                    <span className="tabular-nums">
                      {formatINR(
                        circle.baseDeliveryFee + circle.platformFee + circle.packagingFee,
                      )}
                    </span>{" "}
                    estimated delivery, platform &amp; packaging fees.
                  </>
                )}
              </p>
            </div>

            <div className="shrink-0 text-left sm:text-right">
              <p className="text-xs font-medium text-[#6B645C]">
                Target Basket Progress
              </p>
              <p className="text-base font-extrabold text-[#1C1917] tabular-nums">
                {formatINR(totals.combinedSubtotal)} / {formatINR(totals.targetBudget)}{" "}
                <span className="text-xs font-bold text-[#C85A05]">
                  ({totals.budgetProgressPercent}%)
                </span>
              </p>
            </div>
          </div>

          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#F3E2D0]">
            <div
              className="h-full rounded-full bg-[#FC8019] transition-all duration-300"
              style={{ width: `${totals.budgetProgressPercent}%` }}
            />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B645C]">
            <span>
              Per ordering student fixed-fee share:{" "}
              <strong className="text-[#1C1917] tabular-nums">
                {totals.activeMemberCount > 0
                  ? `~${formatINR(totals.feeSharePerActiveMember)}`
                  : "—"}
              </strong>{" "}
              (vs.{" "}
              <span className="tabular-nums">
                {formatINR(circle.baseDeliveryFee + circle.platformFee + circle.packagingFee)}
              </span>{" "}
              solo est.)
            </span>
            <span className="inline-flex items-center gap-1">
              <Info className="h-3 w-3" />
              Projected fee-split estimate only; no unverified Swiggy coupon discounts claimed.
            </span>
          </div>
        </div>
      </Card>

      {bannerError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          {bannerError}
        </div>
      )}

      {bannerSuccess && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {bannerSuccess}
          </span>
          <button
            type="button"
            onClick={() => setBannerSuccess(null)}
            className="text-emerald-700 hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {cutoffExpired && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">Cutoff Window Reached</p>
              <p className="mt-0.5 text-amber-900">
                New joins and cart edits are paused. Captain{" "}
                <strong>{circle.captainName}</strong> can extend the cutoff by +15m or lock the batch now.
              </p>
            </div>
          </div>
          {isCaptain && (
            <div className="flex flex-wrap gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                loading={busyAction === "lock:EXTEND"}
                onClick={() => handleToggleLock("EXTEND", 15)}
              >
                <Clock className="h-3.5 w-3.5" />
                Extend +15m
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={totals.totalItemCount === 0}
                loading={busyAction === "lock:LOCK"}
                onClick={() => handleToggleLock("LOCK")}
              >
                <Lock className="h-3.5 w-3.5" />
                Lock Batch
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Participant Identity Bar + Quick Join */}
      <Card className="mt-5 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
              Ordering As (Participant Switcher for Demo &amp; Roommates)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {circle.members.map((member) => {
                const active = member.id === activeMemberId;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => selectActiveMember(member.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "border-[#1C1917] bg-[#1C1917] text-white"
                        : "border-[#E7DFD4] bg-[#FAF8F5] text-[#1C1917] hover:border-[#CFC3B2]"
                    }`}
                  >
                    <span>{member.displayName}</span>
                    <span className="opacity-75">({member.roomNumber})</span>
                    {member.role === "CAPTAIN" && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          active
                            ? "bg-[#FC8019] text-white"
                            : "bg-[#FFF3E8] text-[#C85A05]"
                        }`}
                      >
                        Captain
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {!editsBlocked && (
            <div className="flex flex-wrap items-center gap-2">
              {activeMember && activeMember.role !== "CAPTAIN" && (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={busyAction === `leave:${activeMember.id}`}
                  onClick={() =>
                    handleLeaveCircle(activeMember.id, activeMember.displayName)
                  }
                  className="text-red-700 hover:bg-red-50 hover:text-red-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Leave Circle
                </Button>
              )}
              <Button
                variant={showJoinForm ? "ghost" : "outline"}
                size="sm"
                onClick={() => setShowJoinForm((prev) => !prev)}
              >
                <UserPlus className="h-3.5 w-3.5" />
                {showJoinForm ? "Close Join Form" : "Add / Join Participant"}
              </Button>
            </div>
          )}
        </div>

        {showJoinForm && !editsBlocked && (
          <form
            onSubmit={handleJoinCircle}
            className="mt-4 grid gap-3 border-t border-[#F0EAE0] pt-4 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="Student name *"
              className="h-10 rounded-xl border border-[#DFD5C8] bg-white px-3 text-xs focus:border-[#FC8019] focus:outline-none"
            />
            <input
              type="text"
              required
              value={joinRoom}
              onChange={(e) => setJoinRoom(e.target.value)}
              placeholder="Room / Wing (e.g. B-312) *"
              className="h-10 rounded-xl border border-[#DFD5C8] bg-white px-3 text-xs focus:border-[#FC8019] focus:outline-none"
            />
            <input
              type="text"
              value={joinUpi}
              onChange={(e) => setJoinUpi(e.target.value)}
              placeholder="UPI ID (optional)"
              className="h-10 rounded-xl border border-[#DFD5C8] bg-white px-3 text-xs focus:border-[#FC8019] focus:outline-none"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={busyAction === "join"}
            >
              Join Circle
            </Button>
          </form>
        )}
      </Card>

      {/* Main 2-Column Workspace: Menu + Combined Cart & Split Ledger */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Menu */}
        <div className="lg:col-span-7">
          <Card>
            <CardHeader
              title={restaurant ? `${restaurant.name} Menu` : "Restaurant Menu"}
              subtitle={
                isLocked
                  ? "Circle is locked—menu additions are paused."
                  : cutoffExpired
                    ? "Cutoff window ended—awaiting Captain extend (+15m) or lock."
                    : activeMember
                      ? `Adding items as ${activeMember.displayName} (${activeMember.roomNumber})`
                      : "Join the circle above to add dishes"
              }
              action={<Badge tone="neutral">Sample Menu</Badge>}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0EAE0] px-5 py-3">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A8178]" />
                <input
                  type="search"
                  value={menuQuery}
                  onChange={(e) => setMenuQuery(e.target.value)}
                  placeholder="Search dishes..."
                  className="h-9 w-full rounded-xl border border-[#E7DFD4] bg-[#FAF8F5] pl-8 pr-3 text-xs focus:border-[#FC8019] focus:outline-none"
                />
              </div>

              {!editsBlocked && (
                <input
                  type="text"
                  value={itemNote}
                  onChange={(e) => setItemNote(e.target.value)}
                  maxLength={120}
                  placeholder="Optional dish note (e.g. less spicy)"
                  aria-label="Optional dish note"
                  className="h-9 w-full sm:w-52 rounded-xl border border-[#E7DFD4] bg-[#FAF8F5] px-3 text-xs text-[#1C1917] placeholder:text-[#9C9288] focus:border-[#FC8019] focus:outline-none"
                />
              )}

              <button
                type="button"
                onClick={() => setVegOnly((v) => !v)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  vegOnly
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-[#E7DFD4] bg-white text-[#575049]"
                }`}
              >
                <VegIndicator isVeg={true} />
                Veg Only
              </button>
            </div>

            <div className="divide-y divide-[#F0EAE0]">
              {!restaurant ? (
                <div className="p-8 text-center text-sm text-[#6B645C]">
                  Sample menu catalogue for this restaurant is unavailable in the current fixture,
                  but existing cart items and splits remain preserved on the right.
                </div>
              ) : filteredMenu.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#6B645C]">
                  No dishes match your filter.
                </div>
              ) : (
                filteredMenu.map((item) => {
                  const inCart = activeMemberItemsMap.get(item.id);
                  const isBusy =
                    busyAction === `add:${item.id}` ||
                    (inCart && busyAction === `qty:${inCart.itemId}`);

                  return (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-4 px-5 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <VegIndicator isVeg={item.isVeg} />
                          <span className="text-xs font-semibold text-[#78716C]">
                            {item.category}
                          </span>
                          {item.popular && <Badge tone="orange">Popular</Badge>}
                          {item.prepTag && <Badge tone="neutral">{item.prepTag}</Badge>}
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-[#1C1917]">
                          {item.name}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#6B645C]">
                          {item.description}
                        </p>
                        <p className="mt-2 text-sm font-extrabold text-[#1C1917] tabular-nums">
                          {formatINR(item.price)}
                        </p>
                      </div>

                      <div className="shrink-0 pt-1">
                        {inCart ? (
                          <div className="inline-flex items-center rounded-xl border border-[#FC8019] bg-[#FFF3E8]">
                            <button
                              type="button"
                              disabled={editsBlocked || Boolean(isBusy)}
                              onClick={() =>
                                handleUpdateQuantity(inCart.itemId, inCart.quantity - 1)
                              }
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="flex h-9 w-8 items-center justify-center text-[#C85A05] hover:bg-[#FAD6B8]/40 disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-extrabold text-[#1C1917] tabular-nums">
                              {inCart.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={editsBlocked || Boolean(isBusy)}
                              onClick={() =>
                                handleUpdateQuantity(inCart.itemId, inCart.quantity + 1)
                              }
                              aria-label={`Increase quantity of ${item.name}`}
                              className="flex h-9 w-8 items-center justify-center text-[#C85A05] hover:bg-[#FAD6B8]/40 disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={editsBlocked || !activeMember}
                            loading={Boolean(isBusy)}
                            onClick={() => handleAddMenuItem(item.id)}
                            className="border-[#FC8019]/50 text-[#C85A05] hover:bg-[#FFF3E8]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>

        {/* Right: Combined Cart, Fee-Splitting Breakdown & Captain Lock */}
        <div className="space-y-5 lg:col-span-5">
          {/* Combined Bill Breakdown */}
          <Card>
            <CardHeader
              title="Combined Circle Bill"
              subtitle={`${totals.totalItemCount} item(s) across ${totals.activeMemberCount} ordering student(s)`}
            />
            <div className="p-5">
              {totals.totalItemCount === 0 ? (
                <div className="rounded-xl border border-dashed border-[#DFD5C8] bg-[#FAF8F5] p-5 text-center text-xs text-[#6B645C]">
                  No items in the circle cart yet. Pick dishes from the menu to calculate the split.
                </div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between text-[#575049]">
                    <span>Food Subtotal ({totals.totalItemCount} items)</span>
                    <span className="font-semibold text-[#1C1917] tabular-nums">
                      {formatINR(totals.combinedSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#575049]">
                    <span>Shared Delivery Fee (est.)</span>
                    <span className="tabular-nums">{formatINR(totals.baseDeliveryFee)}</span>
                  </div>
                  <div className="flex justify-between text-[#575049]">
                    <span>Platform Fee (est.)</span>
                    <span className="tabular-nums">{formatINR(totals.platformFee)}</span>
                  </div>
                  <div className="flex justify-between text-[#575049]">
                    <span>Restaurant Packaging (est.)</span>
                    <span className="tabular-nums">{formatINR(totals.packagingFee)}</span>
                  </div>
                  <div className="flex justify-between text-[#575049]">
                    <span>Estimated GST ({totals.taxRatePercent}%)</span>
                    <span className="tabular-nums">{formatINR(totals.estimatedTax)}</span>
                  </div>

                  <div className="flex justify-between border-t border-[#EAE2D6] pt-3 text-sm font-extrabold text-[#1C1917]">
                    <span>Combined Total (Simulated)</span>
                    <span className="tabular-nums">{formatINR(totals.grandTotal)}</span>
                  </div>
                </div>
              )}

              {/* Captain Lock Control */}
              <div className="mt-5 border-t border-[#F0EAE0] pt-4">
                {isCaptain ? (
                  isLocked ? (
                    <div className="space-y-3">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                        <p className="font-bold">Batch Locked for Gate Drop</p>
                        <p className="mt-0.5 text-emerald-800">
                          Split shares are frozen. In live Swiggy MCP mode, this consolidated
                          cart syncs to the Captain&apos;s session at checkout.
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="md"
                        className="w-full"
                        loading={busyAction === "lock:REOPEN"}
                        onClick={() => handleToggleLock("REOPEN")}
                      >
                        <Unlock className="h-4 w-4" />
                        Reopen Circle for Edits
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <Button
                        variant="secondary"
                        size="lg"
                        className="w-full"
                        disabled={totals.totalItemCount === 0}
                        loading={busyAction === "lock:LOCK"}
                        onClick={() => handleToggleLock("LOCK")}
                      >
                        <Lock className="h-4 w-4" />
                        Lock Circle &amp; Freeze Split
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        loading={busyAction === "lock:EXTEND"}
                        onClick={() => handleToggleLock("EXTEND", 15)}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        Extend Cutoff +15 mins
                      </Button>
                    </div>
                  )
                ) : (
                  <p className="rounded-xl bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#6B645C]">
                    Switch to Captain{" "}
                    <strong className="text-[#1C1917]">{circle.captainName}</strong> above
                    to lock or reopen this circle.
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Individual Splits & Items */}
          <Card>
            <CardHeader
              title="Individual Fee-Split Ledger"
              subtitle="Fixed fees split equally among ordering members; GST split by food share"
            />
            <div className="divide-y divide-[#F0EAE0]">
              {totals.memberSplits.map((split) => {
                const memberItems = circle.items.filter(
                  (item) => item.memberId === split.memberId,
                );

                return (
                  <div key={split.memberId} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-[#F3EFE9] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#575049]">
                            {split.pickupToken}
                          </span>
                          <span className="text-sm font-bold text-[#1C1917]">
                            {split.displayName}
                          </span>
                          <span className="text-xs text-[#6B645C]">
                            ({split.roomNumber})
                          </span>
                          {split.role === "CAPTAIN" && (
                            <Badge tone="orange">Captain</Badge>
                          )}
                        </div>
                        {split.itemSubtotal > 0 ? (
                          <p className="mt-1 text-[11px] text-[#6B645C] tabular-nums">
                            Food {formatINR(split.itemSubtotal)} + Fee share{" "}
                            {formatINR(split.feeShare)} + Tax {formatINR(split.taxShare)}
                          </p>
                        ) : (
                          <p className="mt-1 text-[11px] text-[#8A8178]">
                            No items added yet (₹0 fee share)
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="text-base font-extrabold text-[#1C1917] tabular-nums">
                          {formatINR(split.totalPayable)}
                        </p>
                        {split.estimatedSavings > 0 && (
                          <p className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                            Est. saves {formatINR(split.estimatedSavings)}
                          </p>
                        )}
                      </div>
                    </div>

                    {memberItems.length > 0 && (
                      <ul className="mt-3 space-y-1.5 rounded-xl bg-[#FAF8F5] p-2.5 text-xs">
                        {memberItems.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <VegIndicator isVeg={item.isVeg} />
                              <div className="min-w-0">
                                <span className="block truncate font-medium text-[#1C1917]">
                                  {item.quantity}x {item.itemName}
                                </span>
                                {item.notes && (
                                  <span className="block truncate text-[10px] text-[#78716C]">
                                    Note: {item.notes}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-semibold text-[#1C1917] tabular-nums">
                                {formatINR(item.unitPrice * item.quantity)}
                              </span>
                              {!editsBlocked &&
                                activeMember &&
                                (item.memberId === activeMember.id || isCaptain) && (
                                  <button
                                    type="button"
                                    disabled={busyAction === `del:${item.id}`}
                                    onClick={() => handleDeleteItem(item.id)}
                                    aria-label={`Remove ${item.itemName}`}
                                    className="rounded p-1 text-[#8A8178] hover:bg-red-50 hover:text-red-600 cursor-pointer disabled:opacity-40"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    {split.totalPayable > 0 && (
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] text-[#6B645C]">
                          Simulated UPI split status
                        </span>
                        <button
                          type="button"
                          disabled={busyAction === `settle:${split.memberId}`}
                          onClick={() =>
                            handleToggleSettled(split.memberId, !split.settled)
                          }
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            split.settled
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                          }`}
                        >
                          {split.settled ? "Marked Paid" : "Mark Paid"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      {/* Batch Lifecycle Stepper & Hostel Gate Pickup Coordination */}
      <BatchLifecycleCard
        circle={circle}
        activeMemberId={activeMemberId}
        isCaptain={isCaptain}
        busyAction={busyAction}
        onAdvanceStage={handleAdvanceStage}
        onTogglePickedUp={handleTogglePickedUp}
      />
    </div>
  );
}
