"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Hash,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  Utensils,
} from "lucide-react";
import { CountdownBadge } from "@/components/CountdownBadge";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  classifyBatchReadiness,
  recommendBatches,
  suggestOrderingWindows,
  type BatchReadinessState,
} from "@/lib/batch-recommender";
import { formatINR, MEAL_TYPE_LABELS } from "@/lib/format";
import { useNowMs } from "@/lib/use-now";
import type {
  CampusGateDTO,
  CircleSummaryDTO,
  MealType,
  OrderLifecycleStage,
} from "@/lib/types";

interface CampusHubClientProps {
  initialCircles: CircleSummaryDTO[];
  gates: CampusGateDTO[];
}

const GATE_STORAGE_KEY = "cc_preferred_gate";

function subscribePreferredGate(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("cc-gate-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("cc-gate-change", callback);
  };
}

const STAGE_SHORT_LABEL: Record<OrderLifecycleStage, string> = {
  COLLECTING: "Collecting",
  BATCH_LOCKED: "Batch Locked",
  SIMULATED_SYNCED: "Synced (Sim)",
  PREPARING: "Preparing (Sim)",
  OUT_FOR_DELIVERY: "Out for Drop (Sim)",
  AT_GATE: "At Gate (Sim)",
  COMPLETED: "Collected",
};

const READINESS_TONE: Record<
  BatchReadinessState,
  "green" | "orange" | "amber" | "slate" | "neutral"
> = {
  READY: "green",
  FILLING: "orange",
  BELOW_TARGET: "amber",
  CUTOFF_ENDED: "amber",
  LOCKED: "slate",
};

export function CampusHubClient({
  initialCircles,
  gates,
}: CampusHubClientProps) {
  const router = useRouter();
  const [circles, setCircles] = useState<CircleSummaryDTO[]>(initialCircles);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [selectedGateId, setSelectedGateId] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "LOCKED">("OPEN");
  const [mealFilter, setMealFilter] = useState<"ALL" | MealType>("ALL");
  const [budgetFilter, setBudgetFilter] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const nowMs = useNowMs();
  const effectiveNowMs = nowMs ?? Date.parse("2026-12-06T15:00:00.000Z");

  // Join by code state
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  // Persisted campus gate onboarding preference
  const preferredGateId = useSyncExternalStore(
    subscribePreferredGate,
    () =>
      typeof window !== "undefined"
        ? window.localStorage.getItem(GATE_STORAGE_KEY)
        : null,
    () => null,
  );

  const preferredGate = useMemo(
    () => gates.find((g) => g.id === preferredGateId) ?? null,
    [gates, preferredGateId],
  );

  function savePreferredGate(gateId: string) {
    if (typeof window !== "undefined") {
      if (gateId) {
        window.localStorage.setItem(GATE_STORAGE_KEY, gateId);
      } else {
        window.localStorage.removeItem(GATE_STORAGE_KEY);
      }
      window.dispatchEvent(new Event("cc-gate-change"));
    }
    if (gateId) {
      setSelectedGateId(gateId);
    } else {
      setSelectedGateId("ALL");
    }
  }

  const filteredCircles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = circles.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (mealFilter !== "ALL" && c.mealType !== mealFilter) return false;
      if (selectedGateId !== "ALL" && c.hostelGate.id !== selectedGateId) return false;
      if (q) {
        const hay = `${c.title} ${c.restaurantName} ${c.cuisine} ${c.code} ${c.hostelGate.hostelName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const scored = recommendBatches(list, {
      preferredGateId,
      preferredMealType: mealFilter === "ALL" ? "ANY" : mealFilter,
      maxBudgetPerPerson: budgetFilter,
      nowMs: effectiveNowMs,
    });
    return scored.map((entry) => entry.circle);
  }, [
    circles,
    selectedGateId,
    statusFilter,
    mealFilter,
    budgetFilter,
    searchQuery,
    preferredGateId,
    effectiveNowMs,
  ]);

  const recommendations = useMemo(() => {
    const openCircles = circles.filter((c) => c.status === "OPEN");
    return recommendBatches(openCircles, {
      preferredGateId,
      preferredMealType: mealFilter === "ALL" ? "ANY" : mealFilter,
      maxBudgetPerPerson: budgetFilter,
      nowMs: effectiveNowMs,
    }).slice(0, 2);
  }, [circles, preferredGateId, mealFilter, budgetFilter, effectiveNowMs]);

  const windowSuggestions = useMemo(
    () =>
      suggestOrderingWindows(
        circles,
        effectiveNowMs,
        preferredGateId ?? (selectedGateId !== "ALL" ? selectedGateId : null),
      ).slice(0, 2),
    [circles, effectiveNowMs, preferredGateId, selectedGateId],
  );

  const openCount = useMemo(
    () => circles.filter((c) => c.status === "OPEN").length,
    [circles],
  );

  async function handleRefreshCircles() {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const res = await fetch("/api/circles");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRefreshError(data.error ?? "Unable to refresh active circles.");
        return;
      }
      if (Array.isArray(data.circles)) {
        setCircles(data.circles);
      }
    } catch {
      setRefreshError("Network error while refreshing circles.");
    } finally {
      setRefreshing(false);
    }
  }

  async function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length < 4) {
      setJoinError("Enter a valid 6-character circle code (e.g. H4BIRY).");
      return;
    }

    setJoining(true);
    setJoinError(null);
    try {
      const res = await fetch(`/api/circles/${encodeURIComponent(cleaned)}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setJoinError(data.error ?? "No circle found with that code.");
        return;
      }
      router.push(`/c/${cleaned}`);
    } catch {
      setJoinError("Unable to verify code right now. Please try again.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Campus Onboarding Strip */}
      <section className="mb-5 rounded-2xl border border-[#E7DFD4] bg-white px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 sm:items-center">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#C85A05] sm:mt-0">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-bold text-[#1C1917]">
                {preferredGate
                  ? `Your Hostel Drop Gate: ${preferredGate.gateLabel} (${preferredGate.hostelName})`
                  : "Set your hostel drop gate to surface nearby batches first"}
              </p>
              <p className="text-[11px] text-[#6B645C]">
                {preferredGate
                  ? `${preferredGate.landmark} • ~${preferredGate.walkTimeMins} min walk`
                  : "Quick campus onboarding — saved locally for your session."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Choose your hostel drop gate"
              value={preferredGateId ?? ""}
              onChange={(e) => savePreferredGate(e.target.value)}
              className="h-9 rounded-xl border border-[#DFD5C8] bg-[#FAF8F5] px-3 text-xs font-semibold text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
            >
              <option value="">All Hostel Gates (Browse Campus)</option>
              {gates.map((gate) => (
                <option key={gate.id} value={gate.id}>
                  {gate.hostelName} — {gate.gateLabel}
                </option>
              ))}
            </select>
            {preferredGate && selectedGateId !== "ALL" && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedGateId("ALL")}
              >
                Show All Gates
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Hero & Join-by-Code Section */}
      <section className="rounded-3xl border border-[#E7DFD4] bg-white p-5 shadow-[0_2px_8px_rgba(28,25,23,0.04)] sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FAD6B8] bg-[#FFF3E8] px-3 py-1 text-xs font-semibold text-[#C85A05]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Campus Food Coordination Layer • Mock Catalogue Demo</span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-4xl">
              Turn fragmented hostel cravings into predictable gate batches.
            </h1>

            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#575049] sm:text-base">
              Join a scheduled hostel-gate batch before cutoff, add your own dishes, and
              see transparent individual fee &amp; tax splits update as classmates join.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href="/create">
                <Button size="lg" variant="primary">
                  <Plus className="h-4 w-4" />
                  Create a Circle
                </Button>
              </Link>
              <Link href="/insights">
                <Button size="lg" variant="outline">
                  Campus Pulse
                </Button>
              </Link>
              <Link href="/pilot">
                <Button size="lg" variant="outline">
                  Pilot Command
                </Button>
              </Link>
              <div className="flex items-center gap-2 rounded-xl border border-[#E7DFD4] bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-medium text-[#575049]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>
                  <strong className="font-bold text-[#1C1917]">{openCount}</strong>{" "}
                  open batches
                </span>
              </div>
            </div>
          </div>

          {/* Join by Code Box */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E7DFD4] bg-[#FAF8F5] p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                  Join by Invite Code
                </span>
                <span className="font-mono text-[11px] font-semibold text-[#C85A05]">
                  e.g. H4BIRY
                </span>
              </div>

              <form onSubmit={handleJoinByCode} className="mt-3 flex gap-2">
                <div className="relative flex-1">
                  <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8178]" />
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCode(e.target.value.toUpperCase());
                      if (joinError) setJoinError(null);
                    }}
                    placeholder="ENTER CODE"
                    maxLength={8}
                    aria-label="Circle invite code"
                    className="h-11 w-full rounded-xl border border-[#DFD5C8] bg-white pl-9 pr-3 font-mono text-sm font-bold uppercase tracking-widest text-[#1C1917] placeholder:font-sans placeholder:tracking-normal placeholder:font-normal placeholder:text-[#9C9288] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/20"
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  loading={joining}
                  className="h-11 px-4"
                >
                  Join
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              {joinError && (
                <p role="alert" className="mt-2 text-xs font-medium text-red-600">
                  {joinError}
                </p>
              )}

              <p className="mt-2.5 text-[11px] leading-snug text-[#6B645C]">
                Sample codes:{" "}
                <button
                  type="button"
                  onClick={() => setJoinCode("H4BIRY")}
                  className="font-mono font-semibold text-[#1C1917] underline decoration-[#FC8019] underline-offset-2 hover:text-[#FC8019] cursor-pointer"
                >
                  H4BIRY
                </button>
                ,{" "}
                <button
                  type="button"
                  onClick={() => setJoinCode("CHAI99")}
                  className="font-mono font-semibold text-[#1C1917] underline decoration-[#FC8019] underline-offset-2 hover:text-[#FC8019] cursor-pointer"
                >
                  CHAI99
                </button>
                ,{" "}
                <button
                  type="button"
                  onClick={() => setJoinCode("LIBTHL")}
                  className="font-mono font-semibold text-[#1C1917] underline decoration-[#FC8019] underline-offset-2 hover:text-[#FC8019] cursor-pointer"
                >
                  LIBTHL
                </button>{" "}
                <span className="text-[#8A8178]">(locked manifest)</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E7DFD4] bg-white p-1">
            {(["OPEN", "ALL", "LOCKED"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === tab
                    ? "bg-[#1C1917] text-white"
                    : "text-[#6B645C] hover:text-[#1C1917]"
                }`}
              >
                {tab === "OPEN" ? "Open Batches" : tab === "LOCKED" ? "Locked / Manifest" : "All"}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by hostel gate"
            value={selectedGateId}
            onChange={(e) => setSelectedGateId(e.target.value)}
            className="h-9 rounded-xl border border-[#E7DFD4] bg-white px-3 text-xs font-semibold text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
          >
            <option value="ALL">All Hostel Drop Gates</option>
            {gates.map((gate) => (
              <option key={gate.id} value={gate.id}>
                {gate.hostelName} — {gate.gateLabel}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by meal window"
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value as "ALL" | MealType)}
            className="h-9 rounded-xl border border-[#E7DFD4] bg-white px-3 text-xs font-semibold text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
          >
            <option value="ALL">All Meal Windows</option>
            <option value="LUNCH">Lunch Drop</option>
            <option value="SNACKS">Evening Snacks</option>
            <option value="DINNER">Dinner Batch</option>
            <option value="LATE_NIGHT">Late-Night Run</option>
          </select>

          <select
            aria-label="Filter by budget comfort"
            value={budgetFilter ?? ""}
            onChange={(e) =>
              setBudgetFilter(e.target.value ? Number(e.target.value) : null)
            }
            className="h-9 rounded-xl border border-[#E7DFD4] bg-white px-3 text-xs font-semibold text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
          >
            <option value="">Any Budget / Student</option>
            <option value="150">Budget ≤ ₹150</option>
            <option value="250">Budget ≤ ₹250</option>
            <option value="350">Budget ≤ ₹350</option>
          </select>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A8178]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurant, dish, hostel..."
              className="h-9 w-full rounded-xl border border-[#E7DFD4] bg-white pl-9 pr-3 text-xs text-[#1C1917] placeholder:text-[#9C9288] focus:border-[#FC8019] focus:outline-none"
            />
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={refreshing}
            onClick={handleRefreshCircles}
            title="Refresh active circles"
            className="h-9 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Refresh</span>
          </Button>
        </div>
      </section>

      {refreshError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700"
        >
          {refreshError}
        </div>
      )}

      {/* Explainable Batch Recommendations & Ordering Window Suggestions */}
      {recommendations.length > 0 && (
        <section className="mt-5 rounded-2xl border border-[#E7DFD4] bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#FC8019]" />
              <h2 className="text-sm font-extrabold text-[#1C1917]">
                Smart Batch Recommendations
              </h2>
              <Badge tone="neutral">Rule-Based Deterministic Score</Badge>
            </div>
            <span className="text-[11px] text-[#6B645C]">
              Ranked by gate match, meal window, threshold momentum, budget &amp; cutoff urgency
            </span>
          </div>

          <div className="mt-3.5 grid gap-3 lg:grid-cols-3">
            {recommendations.map((rec) => (
              <Link
                key={rec.circle.id}
                href={`/c/${rec.circle.code}`}
                className="group rounded-xl border border-[#EFE9DF] bg-[#FAF8F5] p-3.5 transition-all hover:border-[#FC8019]/50 hover:bg-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={READINESS_TONE[rec.readiness.state]}>
                    {rec.readiness.label}
                  </Badge>
                  <span className="font-mono text-xs font-extrabold text-[#C85A05] tabular-nums">
                    Match {rec.score}/100
                  </span>
                </div>
                <p className="mt-2 truncate text-sm font-bold text-[#1C1917] group-hover:text-[#C85A05]">
                  {rec.circle.title}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[#575049]">
                  {rec.circle.restaurantName} • {rec.circle.hostelGate.gateLabel}
                </p>
                <p className="mt-2 text-[11px] leading-snug text-[#6B645C]">
                  {rec.explanationSummary}
                </p>
              </Link>
            ))}

            <div className="rounded-xl border border-[#F5D8BC] bg-[#FFF8F1] p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C85A05]">
                <Clock className="h-3.5 w-3.5" />
                Suggested Windows
              </p>
              <div className="mt-2 space-y-2">
                {windowSuggestions.map((win) => (
                  <div key={win.mealType} className="text-[11px]">
                    <div className="flex items-center justify-between gap-2 font-bold text-[#1C1917]">
                      <span>
                        {MEAL_TYPE_LABELS[win.mealType]} ({win.windowLabel})
                      </span>
                      <span className="text-[#C85A05]">
                        {win.openCount} open
                      </span>
                    </div>
                    <p className="text-[#575049]">{win.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Active Circles Grid */}
      <section className="mt-5">
        {filteredCircles.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-base font-bold text-[#1C1917]">
              No circles match your current filter
            </p>
            <p className="mt-1 text-sm text-[#6B645C]">
              Try switching gates or start a new hostel batch for your wing.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedGateId("ALL");
                  setStatusFilter("ALL");
                  setMealFilter("ALL");
                  setBudgetFilter(null);
                  setSearchQuery("");
                }}
              >
                Reset Filters
              </Button>
              <Link href="/create">
                <Button variant="primary">
                  <Plus className="h-4 w-4" />
                  Start a Circle
                </Button>
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredCircles.map((circle) => {
              const budgetPct = Math.min(
                100,
                Math.round((circle.combinedSubtotal / Math.max(100, circle.targetBudget)) * 100),
              );
              const isPreferredGate = preferredGateId === circle.hostelGate.id;
              const readiness = classifyBatchReadiness(circle, effectiveNowMs);

              return (
                <Card
                  key={circle.id}
                  className={`group flex flex-col justify-between p-5 transition-all duration-150 hover:border-[#D7CBB9] hover:shadow-md ${
                    isPreferredGate ? "ring-1 ring-[#FC8019]/30" : ""
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="orange">
                          {MEAL_TYPE_LABELS[circle.mealType]}
                        </Badge>
                        <Badge tone={READINESS_TONE[readiness.state]}>
                          {readiness.label}
                        </Badge>
                        {circle.isSample && <Badge tone="neutral">Sample Batch</Badge>}
                        {isPreferredGate && <Badge tone="amber">Your Gate</Badge>}
                        {circle.status === "LOCKED" && (
                          <Badge tone="slate">{STAGE_SHORT_LABEL[circle.orderStage]}</Badge>
                        )}
                      </div>
                      <CountdownBadge
                        cutoffAt={circle.cutoffAt}
                        status={circle.status}
                      />
                    </div>

                    <div className="mt-3.5 flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-extrabold tracking-tight text-[#1C1917] group-hover:text-[#C85A05] transition-colors">
                          {circle.title}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#575049]">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1C1917]">
                            <Utensils className="h-3.5 w-3.5 text-[#FC8019]" />
                            {circle.restaurantName}
                          </span>
                          <span>•</span>
                          <span>{circle.cuisine}</span>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg border border-[#E7DFD4] bg-[#FAF8F5] px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-[#1C1917]">
                        {circle.code}
                      </span>
                    </div>

                    <div className="mt-3.5 flex items-start gap-2 rounded-xl bg-[#FAF8F5] px-3 py-2.5 text-xs text-[#575049]">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
                      <div>
                        <span className="font-semibold text-[#1C1917]">
                          {circle.hostelGate.gateLabel}
                        </span>{" "}
                        <span>({circle.hostelGate.hostelName})</span>
                        <p className="text-[11px] text-[#78716C]">
                          {circle.hostelGate.landmark} • ~{circle.hostelGate.walkTimeMins} min walk
                        </p>
                      </div>
                    </div>

                    {/* Basket Progress + Threshold */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#575049]">
                          Group basket:{" "}
                          <strong className="font-bold text-[#1C1917] tabular-nums">
                            {formatINR(circle.combinedSubtotal)}
                          </strong>{" "}
                          / {formatINR(circle.targetBudget)} target
                        </span>
                        <span className="font-semibold text-[#1C1917] tabular-nums">
                          {budgetPct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#EFE9DF]">
                        <div
                          className="h-full rounded-full bg-[#FC8019] transition-all duration-300"
                          style={{ width: `${budgetPct}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#6B645C]">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${
                              circle.thresholdMet ? "text-emerald-600" : "text-[#9C9288]"
                            }`}
                          />
                          {circle.thresholdMet
                            ? `Min batch met (${circle.activeParticipantCount}/${circle.minParticipants} ordering)`
                            : `${circle.activeParticipantCount}/${circle.minParticipants} ordering to meet min batch`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EAE0] pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
                        <Users className="h-3.5 w-3.5 text-[#6B645C]" />
                        {circle.participantCount} joined
                      </span>
                      {circle.estimatedSavingsPerMember > 0 ? (
                        <Badge tone="green">
                          Est. ~{formatINR(circle.estimatedSavingsPerMember)}/person saved (fees)
                        </Badge>
                      ) : (
                        <Badge tone="neutral">Add items to split fees</Badge>
                      )}
                    </div>

                    <Link href={`/c/${circle.code}`}>
                      <Button
                        size="sm"
                        variant={circle.status === "OPEN" ? "primary" : "outline"}
                      >
                        {circle.status === "OPEN" ? "Open Circle" : "Manifest & Split"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <p className="mt-6 text-center text-[11px] text-[#78716C]">
        Estimated savings compare sharing fixed delivery, platform, and packaging fees across
        active circle participants vs. separate solo orders — never guaranteed discounts.
        Sample restaurant pricing is shown until authorized Swiggy MCP access is configured.
      </p>
    </div>
  );
}
