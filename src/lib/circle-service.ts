import { prisma } from "@/lib/db";
import { calculateCircleTotals } from "@/lib/split-engine";
import type {
  CampusGateDTO,
  CircleCartItemDTO,
  CircleDetailDTO,
  CircleMemberDTO,
  CircleStatus,
  CircleSummaryDTO,
  MealType,
  MemberRole,
  OrderLifecycleStage,
} from "@/lib/types";
import type { Prisma } from "@prisma/client";

type CircleWithRelations = Prisma.CircleGetPayload<{
  include: {
    hostelGate: true;
    members: true;
    items: true;
  };
}>;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeCircleCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isCircleAcceptingEdits(circle: {
  status: string;
  cutoffAt: Date;
}): { ok: boolean; reason?: string } {
  if (circle.status !== "OPEN") {
    return {
      ok: false,
      reason: "This circle is locked. Items and membership can no longer be modified.",
    };
  }
  if (circle.cutoffAt.getTime() <= Date.now()) {
    return {
      ok: false,
      reason:
        "This circle's cutoff window has ended. The Captain can extend +15m or lock the batch.",
    };
  }
  return { ok: true };
}

export async function generateUniqueCircleCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    const existing = await prisma.circle.findUnique({
      where: { code },
      select: { id: true },
    });
    if (!existing) return code;
  }
  throw new Error("Could not generate a unique circle invite code.");
}

export function serializeGate(
  gate: CircleWithRelations["hostelGate"],
): CampusGateDTO {
  return {
    id: gate.id,
    campusName: gate.campusName,
    hostelName: gate.hostelName,
    gateLabel: gate.gateLabel,
    landmark: gate.landmark,
    walkTimeMins: gate.walkTimeMins,
    isSample: gate.isSample,
  };
}

export function serializeCircleDetail(record: CircleWithRelations): CircleDetailDTO {
  const members: CircleMemberDTO[] = record.members.map((m) => ({
    id: m.id,
    circleId: m.circleId,
    displayName: m.displayName,
    roomNumber: m.roomNumber,
    role: m.role as MemberRole,
    upiHandle: m.upiHandle,
    settled: m.settled,
    pickedUp: m.pickedUp,
    joinedAt: m.joinedAt.toISOString(),
  }));

  const items: CircleCartItemDTO[] = record.items.map((item) => ({
    id: item.id,
    circleId: item.circleId,
    memberId: item.memberId,
    menuItemId: item.menuItemId,
    itemName: item.itemName,
    category: item.category,
    isVeg: item.isVeg,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    notes: item.notes,
  }));

  const totals = calculateCircleTotals(members, items, {
    circleCode: record.code,
    baseDeliveryFee: record.baseDeliveryFee,
    platformFee: record.platformFee,
    packagingFee: record.packagingFee,
    taxRateBps: record.taxRateBps,
    targetBudget: record.targetBudget,
    minParticipants: record.minParticipants,
  });

  return {
    id: record.id,
    code: record.code,
    title: record.title,
    mealType: record.mealType as MealType,
    hostelGateId: record.hostelGateId,
    hostelGate: serializeGate(record.hostelGate),
    restaurantId: record.restaurantId,
    restaurantName: record.restaurantName,
    cuisine: record.cuisine,
    captainName: record.captainName,
    status: record.status as CircleStatus,
    orderStage: record.orderStage as OrderLifecycleStage,
    cutoffAt: record.cutoffAt.toISOString(),
    minParticipants: record.minParticipants,
    targetBudget: record.targetBudget,
    baseDeliveryFee: record.baseDeliveryFee,
    platformFee: record.platformFee,
    packagingFee: record.packagingFee,
    taxRateBps: record.taxRateBps,
    isSample: record.isSample,
    createdAt: record.createdAt.toISOString(),
    members,
    items,
    totals,
  };
}

export function serializeCircleSummary(record: CircleWithRelations): CircleSummaryDTO {
  const detail = serializeCircleDetail(record);
  return {
    id: detail.id,
    code: detail.code,
    title: detail.title,
    mealType: detail.mealType,
    status: detail.status,
    orderStage: detail.orderStage,
    cutoffAt: detail.cutoffAt,
    minParticipants: detail.minParticipants,
    thresholdMet: detail.totals.thresholdMet,
    restaurantId: detail.restaurantId,
    restaurantName: detail.restaurantName,
    cuisine: detail.cuisine,
    captainName: detail.captainName,
    targetBudget: detail.targetBudget,
    isSample: detail.isSample,
    hostelGate: detail.hostelGate,
    participantCount: detail.totals.totalMemberCount,
    activeParticipantCount: detail.totals.activeMemberCount,
    combinedSubtotal: detail.totals.combinedSubtotal,
    estimatedTotalFeeSavings: detail.totals.estimatedTotalFeeSavings,
    estimatedSavingsPerMember: detail.totals.estimatedSavingsPerMember,
  };
}

export async function listCampusGates(): Promise<CampusGateDTO[]> {
  const gates = await prisma.campusGate.findMany({
    orderBy: [{ hostelName: "asc" }],
  });
  return gates.map(serializeGate);
}

export async function listCircleSummaries(filters?: {
  status?: string;
  gateId?: string;
  q?: string;
}): Promise<CircleSummaryDTO[]> {
  const where: Prisma.CircleWhereInput = {};
  if (filters?.status && (filters.status === "OPEN" || filters.status === "LOCKED")) {
    where.status = filters.status;
  }
  if (filters?.gateId) {
    where.hostelGateId = filters.gateId;
  }
  if (filters?.q?.trim()) {
    const q = filters.q.trim();
    where.OR = [
      { title: { contains: q } },
      { restaurantName: { contains: q } },
      { cuisine: { contains: q } },
      { code: { contains: q.toUpperCase() } },
    ];
  }

  const circles = await prisma.circle.findMany({
    where,
    include: {
      hostelGate: true,
      members: true,
      items: true,
    },
    orderBy: [{ status: "desc" }, { cutoffAt: "asc" }],
  });

  return circles.map(serializeCircleSummary);
}

export async function getCircleDetailByCode(code: string): Promise<CircleDetailDTO | null> {
  const normalized = normalizeCircleCode(code);
  if (!normalized) return null;

  const circle = await prisma.circle.findUnique({
    where: { code: normalized },
    include: {
      hostelGate: true,
      members: true,
      items: true,
    },
  });

  if (!circle) return null;
  return serializeCircleDetail(circle);
}
