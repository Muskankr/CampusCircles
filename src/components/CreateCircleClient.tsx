"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Clock,
  MapPin,
  Sparkles,
  Star,
  User,
  Users,
  Utensils,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { formatINR, MEAL_TYPE_LABELS } from "@/lib/format";
import type { CampusGateDTO, DemoRestaurant, MealType } from "@/lib/types";

interface CreateCircleClientProps {
  gates: CampusGateDTO[];
  restaurants: DemoRestaurant[];
}

const MEAL_OPTIONS: MealType[] = ["LUNCH", "SNACKS", "DINNER", "LATE_NIGHT"];
const CUTOFF_PRESETS = [15, 25, 40, 60];
const BUDGET_PRESETS = [400, 600, 800, 1000];
const THRESHOLD_PRESETS = [1, 2, 3, 4];

export function CreateCircleClient({
  gates,
  restaurants,
}: CreateCircleClientProps) {
  const router = useRouter();

  const [hostelGateId, setHostelGateId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("cc_preferred_gate");
      if (saved && gates.some((g) => g.id === saved)) return saved;
    }
    return gates[0]?.id ?? "";
  });
  const [restaurantId, setRestaurantId] = useState(restaurants[0]?.id ?? "");
  const [mealType, setMealType] = useState<MealType>("DINNER");
  const [title, setTitle] = useState("");
  const [cutoffMinutes, setCutoffMinutes] = useState<number>(25);
  const [minParticipants, setMinParticipants] = useState<number>(2);
  const [targetBudget, setTargetBudget] = useState<number>(600);
  const [captainName, setCaptainName] = useState("");
  const [captainRoom, setCaptainRoom] = useState("");
  const [captainUpi, setCaptainUpi] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedGate = useMemo(
    () => gates.find((g) => g.id === hostelGateId) ?? gates[0],
    [gates, hostelGateId],
  );

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => r.id === restaurantId) ?? restaurants[0],
    [restaurants, restaurantId],
  );

  const suggestedTitle = useMemo(() => {
    if (!selectedGate || !selectedRestaurant) return "Hostel Group Batch";
    const shortHostel = selectedGate.hostelName.split("—")[0].trim();
    return `${shortHostel} ${MEAL_TYPE_LABELS[mealType]} (${selectedRestaurant.name.split(" ")[0]})`;
  }, [selectedGate, selectedRestaurant, mealType]);

  const estimatedSharedFixedFees = useMemo(() => {
    if (!selectedRestaurant) return 75;
    return selectedRestaurant.baseDeliveryFee + 10 + selectedRestaurant.packagingFee;
  }, [selectedRestaurant]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const finalTitle = (title.trim() || suggestedTitle).slice(0, 64);
    if (finalTitle.length < 3) {
      setError("Please enter a circle title (at least 3 characters).");
      return;
    }
    if (!hostelGateId) {
      setError("Please select a hostel drop gate.");
      return;
    }
    if (!restaurantId) {
      setError("Please select a restaurant.");
      return;
    }
    if (captainName.trim().length < 2) {
      setError("Please enter your name as the Circle Captain.");
      return;
    }
    if (captainRoom.trim().length < 1) {
      setError("Please enter your room or wing number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/circles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: finalTitle,
          mealType,
          hostelGateId,
          restaurantId,
          cutoffMinutes,
          minParticipants,
          targetBudget,
          captainName: captainName.trim(),
          captainRoom: captainRoom.trim(),
          captainUpi: captainUpi.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Unable to create circle. Please check your inputs.");
        return;
      }

      const code: string = data.circle.code;
      if (typeof window !== "undefined" && data.memberId) {
        window.localStorage.setItem(`cc_member_${code}`, data.memberId);
      }

      router.push(`/c/${code}?created=1`);
    } catch {
      setError("Network error while creating circle. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#575049] hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Campus Hub
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
            Schedule a Smart Campus Batch
          </h1>
          <p className="mt-1 text-sm text-[#575049]">
            Lock a hostel gate, restaurant, minimum participant threshold, and cutoff timer—then share one 6-character code.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader
              title="1. Choose Hostel Drop Gate"
              subtitle="Consolidated delivery point for everyone in this batch"
              action={<Badge tone="neutral">Sample Campus</Badge>}
            />
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {gates.map((gate) => {
                const active = gate.id === hostelGateId;
                return (
                  <button
                    key={gate.id}
                    type="button"
                    onClick={() => setHostelGateId(gate.id)}
                    className={`relative rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#FC8019] bg-[#FFF3E8]/60 ring-2 ring-[#FC8019]/20"
                        : "border-[#E7DFD4] bg-white hover:border-[#CFC3B2]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-bold text-[#1C1917]">
                        {gate.gateLabel}
                      </span>
                      {active && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FC8019] text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-[#575049]">
                      {gate.hostelName}
                    </p>
                    <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[#78716C]">
                      <MapPin className="h-3 w-3 shrink-0 text-[#FC8019]" />
                      {gate.landmark}
                    </p>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="2. Pick a Restaurant"
              subtitle="Sample campus-nearby catalogue (mock adapter)"
              action={<Badge tone="orange">Mock Catalogue</Badge>}
            />
            <div className="grid gap-3 p-5 sm:grid-cols-2">
              {restaurants.map((rest) => {
                const active = rest.id === restaurantId;
                return (
                  <button
                    key={rest.id}
                    type="button"
                    onClick={() => setRestaurantId(rest.id)}
                    className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#FC8019] bg-[#FFF3E8]/60 ring-2 ring-[#FC8019]/20"
                        : "border-[#E7DFD4] bg-white hover:border-[#CFC3B2]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#1C1917]">{rest.name}</p>
                        <p className="mt-0.5 text-xs text-[#575049]">{rest.cuisine}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                        <Star className="h-3 w-3 fill-emerald-600 text-emerald-600" />
                        {rest.rating}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#6B645C]">
                      <span>~{rest.etaMins} mins</span>
                      <span>•</span>
                      <span>Delivery {formatINR(rest.baseDeliveryFee)}</span>
                      <span>•</span>
                      <span>Pkg {formatINR(rest.packagingFee)}</span>
                      <span>•</span>
                      <span>{rest.menu.length} items</span>
                    </div>
                    {rest.tags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {rest.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-[#F3EFE9] px-2 py-0.5 text-[10px] font-semibold text-[#575049]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="3. Batch Rules, Threshold & Captain Details"
              subtitle="Configure cutoff timing, minimum participants, and target group basket"
            />
            <div className="space-y-5 p-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                  Meal Type
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {MEAL_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setMealType(opt)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                        mealType === opt
                          ? "border-[#1C1917] bg-[#1C1917] text-white"
                          : "border-[#E7DFD4] bg-[#FAF8F5] text-[#575049] hover:border-[#CFC3B2]"
                      }`}
                    >
                      {MEAL_TYPE_LABELS[opt]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="circle-title"
                  className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]"
                >
                  Circle Title
                </label>
                <input
                  id="circle-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={suggestedTitle}
                  maxLength={64}
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#DFD5C8] bg-white px-3.5 text-sm text-[#1C1917] placeholder:text-[#9C9288] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/20"
                />
                <p className="mt-1 text-[11px] text-[#78716C]">
                  Leave blank to auto-use: <span className="font-semibold">{suggestedTitle}</span>
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                    Cutoff (Minutes)
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {CUTOFF_PRESETS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setCutoffMinutes(mins)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums cursor-pointer ${
                          cutoffMinutes === mins
                            ? "border-[#FC8019] bg-[#FFF3E8] text-[#C85A05]"
                            : "border-[#E7DFD4] bg-white text-[#575049]"
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={cutoffMinutes}
                    onChange={(e) => setCutoffMinutes(Number(e.target.value) || 15)}
                    aria-label="Custom cutoff minutes"
                    className="mt-2 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                    Min Participants
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {THRESHOLD_PRESETS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setMinParticipants(count)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums cursor-pointer ${
                          minParticipants === count
                            ? "border-[#FC8019] bg-[#FFF3E8] text-[#C85A05]"
                            : "border-[#E7DFD4] bg-white text-[#575049]"
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={minParticipants}
                    onChange={(e) =>
                      setMinParticipants(
                        Math.min(10, Math.max(1, Number(e.target.value) || 2)),
                      )
                    }
                    aria-label="Custom minimum participants"
                    className="mt-2 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
                  />
                  <p className="mt-1.5 text-[11px] leading-snug text-[#78716C]">
                    Ordering students needed for green readiness.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                    Target Basket (INR)
                  </label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {BUDGET_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTargetBudget(amt)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums cursor-pointer ${
                          targetBudget === amt
                            ? "border-[#FC8019] bg-[#FFF3E8] text-[#C85A05]"
                            : "border-[#E7DFD4] bg-white text-[#575049]"
                        }`}
                      >
                        {formatINR(amt)}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={200}
                    max={10000}
                    step={50}
                    value={targetBudget}
                    onChange={(e) => setTargetBudget(Number(e.target.value) || 200)}
                    aria-label="Custom target budget"
                    className="mt-2 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm tabular-nums focus:border-[#FC8019] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 border-t border-[#F0EAE0] pt-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="captain-name"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Your Name (Captain) *
                  </label>
                  <input
                    id="captain-name"
                    type="text"
                    required
                    value={captainName}
                    onChange={(e) => setCaptainName(e.target.value)}
                    placeholder="e.g. Aarav Singh"
                    className="mt-1 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm focus:border-[#FC8019] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="captain-room"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    Room / Wing *
                  </label>
                  <input
                    id="captain-room"
                    type="text"
                    required
                    value={captainRoom}
                    onChange={(e) => setCaptainRoom(e.target.value)}
                    placeholder="e.g. B-204"
                    className="mt-1 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm focus:border-[#FC8019] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="captain-upi"
                    className="block text-xs font-semibold text-[#1C1917]"
                  >
                    UPI ID (Optional)
                  </label>
                  <input
                    id="captain-upi"
                    type="text"
                    value={captainUpi}
                    onChange={(e) => setCaptainUpi(e.target.value)}
                    placeholder="aarav@okicici"
                    className="mt-1 h-10 w-full rounded-xl border border-[#DFD5C8] bg-white px-3 text-sm focus:border-[#FC8019] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-4">
          <div className="sticky top-24 space-y-4">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#6B645C]">
                  Batch Preview
                </span>
                <Badge tone="orange">{MEAL_TYPE_LABELS[mealType]}</Badge>
              </div>

              <h2 className="mt-3 text-lg font-extrabold text-[#1C1917]">
                {title.trim() || suggestedTitle}
              </h2>

              <div className="mt-3 space-y-2.5 rounded-xl bg-[#FAF8F5] p-3.5 text-xs text-[#575049]">
                <div className="flex items-center gap-2">
                  <Utensils className="h-3.5 w-3.5 text-[#FC8019]" />
                  <span className="font-semibold text-[#1C1917]">
                    {selectedRestaurant?.name ?? "Select restaurant"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
                  <span>
                    {selectedGate?.gateLabel} ({selectedGate?.hostelName})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-[#FC8019]" />
                  <span>Closes in {cutoffMinutes} mins • Target {formatINR(targetBudget)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-[#FC8019]" />
                  <span>Min batch threshold: {minParticipants} ordering student(s)</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-[#FC8019]" />
                  <span>Captain: {captainName.trim() || "You"}</span>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                <p className="flex items-center gap-1.5 font-bold">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                  Estimated Fee-Split Math
                </p>
                <p className="mt-1 leading-relaxed text-emerald-800">
                  Sample fixed fees ({formatINR(estimatedSharedFixedFees)} total: delivery + platform + packaging) estimate{" "}
                  <strong className="font-bold tabular-nums">
                    ~{formatINR(Math.round(estimatedSharedFixedFees / Math.max(2, minParticipants)))}/student
                  </strong>{" "}
                  at {Math.max(2, minParticipants)} ordering members (estimate only).
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
                >
                  {error}
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="mt-5 w-full"
              >
                Create Circle &amp; Generate Code
              </Button>

              <p className="mt-2.5 text-center text-[11px] text-[#78716C]">
                A unique 6-character invite code will be saved in SQLite.
              </p>
            </Card>
          </div>
        </div>
      </form>
    </div>
  );
}
