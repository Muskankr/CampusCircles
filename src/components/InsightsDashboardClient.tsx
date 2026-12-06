"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Clock,
  Info,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Users,
  Utensils,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { formatINR, MEAL_TYPE_LABELS } from "@/lib/format";
import type { InsightsScope } from "@/lib/insights-service";
import type { CampusInsightsDTO } from "@/lib/types";

interface InsightsDashboardClientProps {
  initialInsights: CampusInsightsDTO;
}

const BAND_COLORS = [
  "bg-[#FDBA84]",
  "bg-[#FC8019]",
  "bg-[#C85A05]",
  "bg-[#1C1917]",
];

export function InsightsDashboardClient({
  initialInsights,
}: InsightsDashboardClientProps) {
  const [insights, setInsights] = useState<CampusInsightsDTO>(initialInsights);
  const [scope, setScope] = useState<InsightsScope>("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadScope(nextScope: InsightsScope) {
    setScope(nextScope);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/insights?scope=${encodeURIComponent(nextScope)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Unable to load insights for this filter.");
        return;
      }
      if (data.insights) {
        setInsights(data.insights);
      }
    } catch {
      setError("Network error while refreshing campus insights.");
    } finally {
      setLoading(false);
    }
  }

  const maxMealSubtotal = Math.max(
    1,
    ...insights.mealTypes.map((m) => m.subtotal),
  );
  const maxCuisineItems = Math.max(
    1,
    ...insights.cuisines.map((c) => Math.max(c.itemCount, c.circleCount)),
  );
  const maxTrendBatches = Math.max(
    1,
    ...insights.simulatedTrends.map((t) => t.simulatedBatches),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Top Breadcrumb & Controls */}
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
              Campus Demand Intelligence
            </h1>
            <Badge tone="amber">Simulated + Sample Demo Data</Badge>
          </div>
          <p className="mt-1 max-w-2xl text-sm text-[#575049]">
            Aggregated hostel meal windows, cuisine demand, price-band preferences, and
            gate drop hotspots—built from anonymized batch records and simulated campus patterns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E7DFD4] bg-white p-1">
            {(
              [
                { key: "all", label: "All Batches" },
                { key: "sample", label: "Sample Fixtures" },
                { key: "live", label: "User-Created" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={loading}
                onClick={() => loadScope(opt.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  scope === opt.key
                    ? "bg-[#1C1917] text-white"
                    : "text-[#6B645C] hover:text-[#1C1917]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={loading}
            onClick={() => loadScope(scope)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Provenance & Privacy Guardrail Banner */}
      <Card className="mt-5 border-[#F5D8BC] bg-[#FFF8F1] p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex items-start gap-2.5 text-xs text-[#575049]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#C85A05]" />
            <div>
              <p className="font-bold text-[#1C1917]">
                Simulated Prototype Telemetry (Not Primary Student Research)
              </p>
              <p className="mt-0.5 leading-relaxed">
                {insights.provenance.sampleNote}{" "}
                {insights.provenance.primaryValidationStatus}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-[#575049]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <p className="font-bold text-[#1C1917]">Privacy-Safe Aggregation</p>
              <p className="mt-0.5 leading-relaxed">
                {insights.provenance.privacyNote}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <section className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
            Circles Analyzed
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#1C1917] tabular-nums">
            {insights.totals.totalCircles}
          </p>
          <p className="mt-1 text-xs text-[#6B645C] tabular-nums">
            {insights.totals.sampleCircles} sample • {insights.totals.userCreatedCircles}{" "}
            user-created
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
            Avg Ordering Students
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#1C1917] tabular-nums">
            {insights.totals.avgOrderingMembersPerBatch}
          </p>
          <p className="mt-1 text-xs text-[#6B645C] tabular-nums">
            {insights.totals.totalParticipations} total batch participations
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
            Avg Group Basket
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#FC8019] tabular-nums">
            {formatINR(insights.totals.avgBasketSubtotal)}
          </p>
          <p className="mt-1 text-xs text-[#6B645C]">
            Food subtotal before shared fixed fees
          </p>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
            Batch Lifecycle Mix
          </p>
          <p className="mt-2 text-2xl font-extrabold text-[#1C1917] tabular-nums">
            {insights.totals.openCircles}{" "}
            <span className="text-sm font-semibold text-[#6B645C]">open</span> /{" "}
            {insights.totals.lockedCircles}{" "}
            <span className="text-sm font-semibold text-[#6B645C]">locked</span>
          </p>
          <p className="mt-1 text-xs text-[#6B645C]">
            Active collecting vs frozen manifests
          </p>
        </Card>
      </section>

      {insights.totals.totalCircles === 0 && (
        <Card className="mt-5 p-8 text-center">
          <p className="text-base font-bold text-[#1C1917]">
            No batches found in the &ldquo;User-Created&rdquo; filter yet
          </p>
          <p className="mt-1 text-sm text-[#6B645C]">
            Create a live campus circle and add items to see your own batches appear in
            the aggregate telemetry alongside simulated patterns below.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Button variant="outline" onClick={() => loadScope("all")}>
              Show All Batches
            </Button>
            <Link href="/create">
              <Button variant="primary">
                <Plus className="h-4 w-4" />
                Create a Circle
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {/* Main Analytics Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Meal-Time Demand Patterns */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Meal-Time Demand Patterns"
            subtitle="Aggregated batch count & food basket volume by campus meal slot"
            action={<Badge tone="neutral">DB Aggregate</Badge>}
          />
          <div className="space-y-4 p-5">
            {insights.mealTypes.map((meal) => {
              const widthPct =
                meal.subtotal > 0
                  ? Math.max(8, Math.round((meal.subtotal / maxMealSubtotal) * 100))
                  : 0;
              return (
                <div key={meal.mealType}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1C1917]">
                      {MEAL_TYPE_LABELS[meal.mealType]}
                    </span>
                    <span className="text-[#575049] tabular-nums">
                      <strong>{meal.circleCount}</strong> batch(es) •{" "}
                      <strong className="text-[#1C1917]">
                        {formatINR(meal.subtotal)}
                      </strong>
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#EFE9DF]">
                    <div
                      className="h-full rounded-full bg-[#FC8019] transition-all duration-300"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Price-Range Preferences */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Price-Range Preferences (Per Dish)"
            subtitle="Distribution of ordered dish unit prices across active & sample batches"
            action={<Badge tone="neutral">DB Aggregate</Badge>}
          />
          <div className="p-5">
            {/* Segmented Stacked Bar */}
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-[#EFE9DF]">
              {insights.priceBands.map((band, idx) =>
                band.sharePercent > 0 ? (
                  <div
                    key={band.band}
                    title={`${band.band}: ${band.sharePercent}%`}
                    className={`${BAND_COLORS[idx % BAND_COLORS.length]} transition-all duration-300`}
                    style={{ width: `${band.sharePercent}%` }}
                  />
                ) : null,
              )}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {insights.priceBands.map((band, idx) => (
                <div
                  key={band.band}
                  className="rounded-xl border border-[#E7DFD4] bg-[#FAF8F5] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-[#1C1917]">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${BAND_COLORS[idx % BAND_COLORS.length]}`}
                      />
                      {band.band}
                    </span>
                    <span className="font-mono text-xs font-extrabold text-[#C85A05] tabular-nums">
                      {band.sharePercent}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#6B645C] tabular-nums">
                    {band.itemCount} dish unit(s) ordered
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Aggregated Cuisine Preferences */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Aggregated Cuisine Preferences"
            subtitle="Most frequently batched cuisines across campus drop circles"
            action={<Utensils className="h-4 w-4 text-[#FC8019]" />}
          />
          <div className="p-5">
            {insights.cuisines.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#DFD5C8] bg-[#FAF8F5] p-5 text-center text-xs text-[#6B645C]">
                No cuisine data in the selected scope yet.
              </p>
            ) : (
              <div className="space-y-4">
                {insights.cuisines.map((c) => {
                  const score = Math.max(c.itemCount, c.circleCount);
                  const pct = Math.max(10, Math.round((score / maxCuisineItems) * 100));
                  return (
                    <div key={c.cuisine}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#1C1917]">{c.cuisine}</span>
                        <span className="shrink-0 text-[#575049] tabular-nums">
                          {c.circleCount} circle(s) • {c.itemCount} item(s)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#EFE9DF]">
                        <div
                          className="h-full rounded-full bg-[#1C1917] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* Popular Campus Ordering Windows */}
        <Card className="lg:col-span-6">
          <CardHeader
            title="Popular Campus Ordering Windows"
            subtitle="Simulated campus demand index alongside live DB batches per window"
            action={<Badge tone="amber">Simulated Baseline</Badge>}
          />
          <div className="space-y-3.5 p-5">
            {insights.orderingWindows.map((win) => (
              <div
                key={win.windowLabel}
                className="rounded-xl border border-[#EFE9DF] bg-[#FAF8F5] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#1C1917]">
                    <Clock className="h-3.5 w-3.5 text-[#FC8019]" />
                    {win.windowLabel}
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-[#575049] border border-[#E7DFD4]">
                      {win.dbCircleCount} DB batch(es)
                    </span>
                    <span className="font-bold text-[#C85A05]">
                      {win.simulatedDemandIndex}/100 sim index
                    </span>
                  </div>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EAE2D6]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FDBA84] to-[#FC8019]"
                    style={{ width: `${win.simulatedDemandIndex}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Simulated Weekly Demand Curve */}
        <Card className="lg:col-span-7">
          <CardHeader
            title="Simulated Weekly Batch & Group-Size Trend"
            subtitle="Illustrative campus cadence (weeknight study vs. weekend hostel spikes)"
            action={<Badge tone="amber">Simulated Model</Badge>}
          />
          <div className="p-5">
            <div className="grid grid-cols-7 items-end gap-2 sm:gap-3 pt-4">
              {insights.simulatedTrends.map((day) => {
                const heightPx = Math.max(
                  24,
                  Math.round((day.simulatedBatches / maxTrendBatches) * 136),
                );
                return (
                  <div
                    key={day.dayLabel}
                    className="flex flex-col items-center text-center"
                  >
                    <span className="text-[11px] font-bold text-[#1C1917] tabular-nums">
                      {day.simulatedBatches}
                    </span>
                    <div className="mt-1.5 flex h-36 w-full items-end justify-center rounded-xl bg-[#FAF8F5] px-1.5 pb-1.5">
                      <div
                        className="w-full max-w-[34px] rounded-lg bg-[#FC8019] transition-all duration-300"
                        style={{ height: `${heightPx}px` }}
                        title={`${day.dayLabel}: ${day.simulatedBatches} simulated batches, avg ${day.simulatedAvgGroupSize} students`}
                      />
                    </div>
                    <span className="mt-2 text-xs font-bold text-[#575049]">
                      {day.dayLabel}
                    </span>
                    <span className="text-[10px] text-[#78716C] tabular-nums">
                      ~{day.simulatedAvgGroupSize}/grp
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-[11px] text-[#78716C]">
              <TrendingUp className="h-3.5 w-3.5 text-[#FC8019]" />
              Simulated weekly projection illustrating how weekend &amp; late-night
              batches can consolidate solo fee friction. Not empirical campus data.
            </p>
          </div>
        </Card>

        {/* Hostel Gate Hotspots */}
        <Card className="lg:col-span-5">
          <CardHeader
            title="Hostel Gate Drop Hotspots"
            subtitle="Aggregated volume by campus gate (zero student PII)"
            action={<BarChart3 className="h-4 w-4 text-[#FC8019]" />}
          />
          <div className="divide-y divide-[#F0EAE0]">
            {insights.gates.map((gate) => (
              <div
                key={gate.gateId}
                className="flex items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
                    <span className="truncate">{gate.gateLabel}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#6B645C]">
                    {gate.hostelName}
                  </p>
                </div>

                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-xs font-extrabold text-[#1C1917]">
                    {gate.circleCount} batch(es)
                  </p>
                  <p className="inline-flex items-center gap-1 text-[11px] text-[#6B645C]">
                    <Users className="h-3 w-3" />
                    {gate.totalParticipants} joined
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
