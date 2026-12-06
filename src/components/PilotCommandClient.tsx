"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileText,
  Info,
  RefreshCw,
  Sliders,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { formatINR, MEAL_TYPE_LABELS } from "@/lib/format";
import {
  calculatePilotImpactScenario,
  type PilotConfigInput,
  type PilotTelemetryDTO,
} from "@/lib/pilot-model";
import type { CampusGateDTO, MealType } from "@/lib/types";

interface PilotCommandClientProps {
  initialTelemetry: PilotTelemetryDTO;
  gates: CampusGateDTO[];
}

const ALL_WINDOWS: MealType[] = ["LUNCH", "SNACKS", "DINNER", "LATE_NIGHT"];
const EVALUATION_METRICS = [
  { id: "batch_completion_rate", label: "Batch Completion Rate (% hitting min size)" },
  { id: "solo_trip_consolidation", label: "Rider Drop Consolidation Ratio" },
  { id: "fee_savings_per_student", label: "Student Fee Savings vs. Solo Baseline" },
  { id: "repeat_participation", label: "2-Week Repeat Student Participation" },
  { id: "gate_handoff_time", label: "Gate Pickup & Split Settlement Time" },
];

export function PilotCommandClient({
  initialTelemetry,
  gates,
}: PilotCommandClientProps) {
  const [telemetry, setTelemetry] = useState<PilotTelemetryDTO>(initialTelemetry);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const [config, setConfig] = useState<PilotConfigInput>({
    gateId: gates[0]?.id ?? "",
    pilotDurationDays: 14,
    minBatchSize: 3,
    orderingWindows: ["DINNER", "LATE_NIGHT"],
    targetBatchesPerDay: 4,
    targetParticipationPercent: 65,
    evaluationMetrics: [
      "batch_completion_rate",
      "solo_trip_consolidation",
      "fee_savings_per_student",
    ],
  });

  const selectedGate = useMemo(
    () => gates.find((g) => g.id === config.gateId) ?? gates[0],
    [gates, config.gateId],
  );

  const projection = useMemo(
    () => calculatePilotImpactScenario(config),
    [config],
  );

  const maxFunnelCount = Math.max(
    1,
    ...telemetry.funnel.map((f) => f.count),
  );

  async function handleRefresh() {
    setRefreshing(true);
    setRefreshError(null);
    try {
      const res = await fetch("/api/pilot");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRefreshError(data.error ?? "Unable to refresh pilot telemetry.");
        return;
      }
      if (data.telemetry) setTelemetry(data.telemetry);
    } catch {
      setRefreshError("Network error while refreshing pilot telemetry.");
    } finally {
      setRefreshing(false);
    }
  }

  function toggleWindow(win: MealType) {
    setConfig((prev) => {
      const exists = prev.orderingWindows.includes(win);
      if (exists && prev.orderingWindows.length === 1) return prev;
      return {
        ...prev,
        orderingWindows: exists
          ? prev.orderingWindows.filter((w) => w !== win)
          : [...prev.orderingWindows, win],
      };
    });
  }

  function toggleMetric(metricId: string) {
    setConfig((prev) => {
      const exists = prev.evaluationMetrics.includes(metricId);
      return {
        ...prev,
        evaluationMetrics: exists
          ? prev.evaluationMetrics.filter((m) => m !== metricId)
          : [...prev.evaluationMetrics, metricId],
      };
    });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#575049] hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Campus Hub
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
              Campus Pilot Command Center
            </h1>
            <Badge tone="amber">Pilot Evaluation &amp; Scenario Model</Badge>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-[#575049]">
            Monitor prototype batch conversion telemetry and configure a controlled campus
            pilot to evaluate student savings and delivery trip consolidation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/insights">
            <Button type="button" size="sm" variant="outline">
              Campus Pulse
            </Button>
          </Link>
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={refreshing}
            onClick={handleRefresh}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Telemetry
          </Button>
        </div>
      </div>

      {/* Honest Provenance Banner */}
      <Card className="mt-5 border-[#F5D8BC] bg-[#FFF8F1] p-4 sm:p-5">
        <div className="flex items-start gap-2.5 text-xs text-[#575049]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C85A05]" />
          <div>
            <p className="font-bold text-[#1C1917]">
              Distinguishing Prototype Records from Modeled Business Impact
            </p>
            <p className="mt-0.5 leading-relaxed">{telemetry.provenanceNote}</p>
          </div>
        </div>
      </Card>

      {refreshError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          {refreshError}
        </div>
      )}

      {/* Observed Telemetry Summary */}
      <section className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
            Sample vs. Live Circles
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#1C1917] tabular-nums">
            {telemetry.counts.totalCircles}
          </p>
          <p className="mt-1 text-xs text-[#6B645C] tabular-nums">
            {telemetry.counts.sampleCircles} sample fixtures •{" "}
            {telemetry.counts.userCreatedCircles} user-created
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
            Batch States
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#1C1917] tabular-nums">
            {telemetry.counts.activeOpenBatches}{" "}
            <span className="text-sm font-semibold text-[#6B645C]">active</span> /{" "}
            {telemetry.counts.completedBatches}{" "}
            <span className="text-sm font-semibold text-[#6B645C]">completed</span>
          </p>
          <p className="mt-1 text-xs text-[#6B645C] tabular-nums">
            {telemetry.counts.lockedBatches} locked total
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
            Avg Batch Size
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#FC8019] tabular-nums">
            {telemetry.counts.avgOrderingMembersPerBatch}
          </p>
          <p className="mt-1 text-xs text-[#6B645C] tabular-nums">
            ordering / {telemetry.counts.avgParticipantsPerBatch} joined per batch
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
            Repeat Participants
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#1C1917] tabular-nums">
            {telemetry.counts.repeatParticipantsObserved}
          </p>
          <p className="mt-1 text-xs text-[#6B645C]">
            Observed across ≥2 DB batches (anonymized)
          </p>
        </Card>
      </section>

      {/* Funnel + Popular Cuisines / Budget Segments */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader
            title="Participation &amp; Conversion Funnel"
            subtitle="Step-by-step progression from circle join to gate pickup completion"
            action={<Badge tone="neutral">SQLite Observed</Badge>}
          />
          <div className="space-y-4 p-5">
            {telemetry.funnel.map((step) => {
              const pct =
                step.count > 0
                  ? Math.max(8, Math.round((step.count / maxFunnelCount) * 100))
                  : 0;
              return (
                <div key={step.stage}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1C1917]">{step.stage}</span>
                    <span className="font-mono font-extrabold text-[#C85A05] tabular-nums">
                      {step.count}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EFE9DF]">
                    <div
                      className="h-full rounded-full bg-[#1C1917] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#6B645C]">{step.note}</p>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader
            title="Observed Cuisine &amp; Budget Segments"
            subtitle="Aggregated batch demand profile supporting pilot restaurant selection"
          />
          <div className="space-y-5 p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                Popular Cuisines
              </p>
              <div className="mt-2.5 space-y-2">
                {telemetry.popularCuisines.length === 0 ? (
                  <p className="text-xs text-[#6B645C]">No cuisine records yet.</p>
                ) : (
                  telemetry.popularCuisines.map((c) => (
                    <div
                      key={c.cuisine}
                      className="flex items-center justify-between rounded-xl border border-[#EFE9DF] bg-[#FAF8F5] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#1C1917]">{c.cuisine}</span>
                      <span className="text-[#575049] tabular-nums">
                        {c.circleCount} batch(es) • {c.itemCount} item(s)
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                Budget Segments (Dish Unit Prices)
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {telemetry.budgetSegments.map((seg) => (
                  <div
                    key={seg.band}
                    className="rounded-xl border border-[#E7DFD4] bg-white px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#1C1917]">{seg.band}</span>
                      <span className="font-mono font-bold text-[#C85A05] tabular-nums">
                        {seg.sharePercent}%
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#6B645C] tabular-nums">
                      {seg.itemCount} item unit(s)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Pilot Configuration & Business Impact Model */}
      <Card className="mt-6">
        <CardHeader
          title="Pilot Configuration &amp; Modeled Impact Simulator"
          subtitle="Configure a controlled campus test and inspect projected outcomes under explicit assumptions"
          action={
            <Badge tone="amber">
              <Sliders className="h-3 w-3" />
              Modeled Scenario
            </Badge>
          }
        />

        <div className="grid gap-6 p-5 lg:grid-cols-12">
          {/* Left: Pilot Parameters */}
          <div className="space-y-5 lg:col-span-6">
            <div>
              <label
                htmlFor="pilot-gate"
                className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]"
              >
                Target Campus Gate
              </label>
              <select
                id="pilot-gate"
                value={config.gateId}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, gateId: e.target.value }))
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-xs font-semibold text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
              >
                {gates.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.hostelName} — {g.gateLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pilot-duration"
                  className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]"
                >
                  Pilot Duration (Days)
                </label>
                <input
                  id="pilot-duration"
                  type="number"
                  min={7}
                  max={90}
                  value={config.pilotDurationDays}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      pilotDurationDays: Math.max(1, Number(e.target.value) || 14),
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pilot-batch-size"
                  className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]"
                >
                  Minimum Batch Size
                </label>
                <input
                  id="pilot-batch-size"
                  type="number"
                  min={2}
                  max={10}
                  value={config.minBatchSize}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      minBatchSize: Math.max(2, Number(e.target.value) || 3),
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pilot-daily-batches"
                  className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]"
                >
                  Target Batches / Day
                </label>
                <input
                  id="pilot-daily-batches"
                  type="number"
                  min={1}
                  max={30}
                  value={config.targetBatchesPerDay}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      targetBatchesPerDay: Math.max(1, Number(e.target.value) || 4),
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="pilot-participation"
                  className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]"
                >
                  Target Participation (%)
                </label>
                <input
                  id="pilot-participation"
                  type="number"
                  min={10}
                  max={100}
                  step={5}
                  value={config.targetParticipationPercent}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      targetParticipationPercent: Math.min(
                        100,
                        Math.max(10, Number(e.target.value) || 65),
                      ),
                    }))
                  }
                  className="mt-1.5 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                Enabled Ordering Windows
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {ALL_WINDOWS.map((win) => {
                  const active = config.orderingWindows.includes(win);
                  return (
                    <button
                      key={win}
                      type="button"
                      onClick={() => toggleWindow(win)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#FC8019] bg-[#FFF3E8] text-[#C85A05]"
                          : "border-[#E7DFD4] bg-[#FAF8F5] text-[#575049]"
                      }`}
                    >
                      {MEAL_TYPE_LABELS[win]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                Pilot Evaluation Metrics
              </span>
              <div className="mt-2 space-y-1.5">
                {EVALUATION_METRICS.map((metric) => {
                  const checked = config.evaluationMetrics.includes(metric.id);
                  return (
                    <label
                      key={metric.id}
                      className="flex items-center gap-2 rounded-lg border border-[#EFE9DF] bg-[#FAF8F5] px-3 py-2 text-xs text-[#1C1917] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMetric(metric.id)}
                        className="accent-[#FC8019]"
                      />
                      <span>{metric.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Modeled Output + Explicit Assumptions */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-[#E7DFD4] bg-[#FAF8F5] p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                    Modeled Impact ({config.pilotDurationDays}-Day Pilot)
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm font-extrabold text-[#1C1917]">
                    <Compass className="h-4 w-4 text-[#FC8019]" />
                    {selectedGate?.gateLabel ?? "Selected Gate"}
                  </p>
                </div>
                <TrendingUp className="h-5 w-5 text-[#FC8019]" />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E7DFD4] bg-white p-3.5">
                  <p className="text-[11px] font-semibold text-[#6B645C]">
                    Projected Batches / Orders
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-[#1C1917] tabular-nums">
                    {projection.totalProjectedBatches}{" "}
                    <span className="text-xs font-semibold text-[#6B645C]">
                      ({projection.totalProjectedStudentOrders} student meals)
                    </span>
                  </p>
                </div>

                <div className="rounded-xl border border-[#E7DFD4] bg-white p-3.5">
                  <p className="text-[11px] font-semibold text-[#6B645C]">
                    Rider Trips Consolidated
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
                    {projection.soloTripsAvoided}{" "}
                    <span className="text-xs font-semibold text-[#575049]">
                      solo drops avoided
                    </span>
                  </p>
                </div>

                <div className="rounded-xl border border-[#E7DFD4] bg-white p-3.5">
                  <p className="text-[11px] font-semibold text-[#6B645C]">
                    Est. Student Fee Savings
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-[#FC8019] tabular-nums">
                    {formatINR(projection.estimatedStudentFeeSavingsTotal)}
                  </p>
                  <p className="text-[11px] text-[#6B645C] tabular-nums">
                    ~{formatINR(projection.estimatedStudentFeeSavingsPerOrder)}/student order
                  </p>
                </div>

                <div className="rounded-xl border border-[#E7DFD4] bg-white p-3.5">
                  <p className="text-[11px] font-semibold text-[#6B645C]">
                    Modeled Pilot GOV
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-[#1C1917] tabular-nums">
                    {formatINR(projection.projectedPilotGovINR)}
                  </p>
                  <p className="text-[11px] text-[#6B645C]">
                    Across {config.orderingWindows.length} window(s)
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#F5D8BC] bg-[#FFF8F1] p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#C85A05]">
                <ClipboardList className="h-3.5 w-3.5" />
                Explicit Model Assumptions (Not Claimed Outcomes)
              </p>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#575049]">
                {projection.assumptions.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C85A05]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E7DFD4] bg-white px-4 py-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#575049]">
                <FileText className="h-4 w-4 text-[#FC8019]" />
                Field research instruments &amp; pilot hypotheses live in{" "}
                <code className="font-mono font-semibold text-[#1C1917]">
                  docs/CAMPUS_VALIDATION_PLAN.md
                </code>
              </span>
              <Link href="/create" className="font-bold text-[#C85A05] hover:underline">
                Test Live Batch Flow →
              </Link>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
