import type {
  CircleCartItemDTO,
  CircleMemberDTO,
  CircleTotalsBreakdown,
  MemberSplitBreakdown,
} from "@/lib/types";

export interface SplitConfigInput {
  circleCode?: string;
  baseDeliveryFee: number;
  platformFee: number;
  packagingFee: number;
  taxRateBps: number;
  targetBudget: number;
  minParticipants?: number;
}

/**
 * Distributes an integer rupee total across weights using the largest-remainder
 * method so that the sum of allocated shares ALWAYS equals `total` exactly.
 */
export function allocateIntegerShares(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  if (total <= 0) return weights.map(() => 0);

  const totalWeight = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
  if (totalWeight === 0) {
    return weights.map(() => 0);
  }

  const exactShares = weights.map((w) => (total * Math.max(0, w)) / totalWeight);
  const floored = exactShares.map((s) => Math.floor(s));
  let remainder = total - floored.reduce((acc, s) => acc + s, 0);

  const orderByFraction = exactShares
    .map((s, idx) => ({ idx, frac: s - floored[idx] }))
    .sort((a, b) => b.frac - a.frac || a.idx - b.idx);

  for (let i = 0; i < orderByFraction.length && remainder > 0; i++) {
    floored[orderByFraction[i].idx] += 1;
    remainder -= 1;
  }

  return floored;
}

/**
 * Calculates individual totals, combined cart totals, transparent fee splitting,
 * minimum-participant threshold readiness, and clearly-estimated Co-op Savings Bar metrics.
 */
export function calculateCircleTotals(
  members: CircleMemberDTO[],
  items: CircleCartItemDTO[],
  config: SplitConfigInput,
): CircleTotalsBreakdown {
  const itemAggByMember = new Map<string, { subtotal: number; count: number }>();

  for (const item of items) {
    if (item.quantity <= 0 || item.unitPrice < 0) continue;
    const current = itemAggByMember.get(item.memberId) ?? { subtotal: 0, count: 0 };
    current.subtotal += item.unitPrice * item.quantity;
    current.count += item.quantity;
    itemAggByMember.set(item.memberId, current);
  }

  const combinedSubtotal = Array.from(itemAggByMember.values()).reduce(
    (sum, m) => sum + m.subtotal,
    0,
  );
  const totalItemCount = Array.from(itemAggByMember.values()).reduce(
    (sum, m) => sum + m.count,
    0,
  );

  // Sort members deterministically: Captain first, then join order
  const sortedMembers = [...members].sort((a, b) => {
    if (a.role === "CAPTAIN" && b.role !== "CAPTAIN") return -1;
    if (a.role !== "CAPTAIN" && b.role === "CAPTAIN") return 1;
    return a.joinedAt.localeCompare(b.joinedAt);
  });

  const activeIndices: number[] = [];
  const subtotals = sortedMembers.map((member, index) => {
    const subtotal = itemAggByMember.get(member.id)?.subtotal ?? 0;
    if (subtotal > 0) activeIndices.push(index);
    return subtotal;
  });

  const activeMemberCount = activeIndices.length;
  const minParticipants = Math.max(1, config.minParticipants ?? 2);
  const thresholdMet = activeMemberCount >= minParticipants;
  const hasItems = combinedSubtotal > 0 && activeMemberCount > 0;

  const baseDeliveryFee = Math.max(0, config.baseDeliveryFee);
  const platformFee = Math.max(0, config.platformFee);
  const packagingFee = Math.max(0, config.packagingFee);
  const sharedFeesTotal = hasItems ? baseDeliveryFee + platformFee + packagingFee : 0;

  const estimatedTax = hasItems
    ? Math.round((combinedSubtotal * Math.max(0, config.taxRateBps)) / 10000)
    : 0;

  const grandTotal = combinedSubtotal + sharedFeesTotal + estimatedTax;

  // Allocate shared fixed fees equally across active ordering members
  const feeWeights = subtotals.map((s) => (s > 0 ? 1 : 0));
  const feeShares = allocateIntegerShares(sharedFeesTotal, feeWeights);

  // Allocate estimated GST proportionally to food subtotal
  const taxShares = allocateIntegerShares(estimatedTax, subtotals);

  // Compare solo fixed-fee baseline (delivery + platform + packaging) vs circle fee share
  const soloFixedFeePerOrder = baseDeliveryFee + platformFee + packagingFee;
  const soloCombinedFeesEstimate = hasItems ? activeMemberCount * soloFixedFeePerOrder : 0;
  const estimatedTotalFeeSavings = hasItems
    ? Math.max(0, soloCombinedFeesEstimate - sharedFeesTotal)
    : 0;
  const estimatedSavingsPerMember = hasItems
    ? Math.round(estimatedTotalFeeSavings / activeMemberCount)
    : 0;

  const tokenPrefix = (config.circleCode?.trim() || "CC")
    .slice(0, 3)
    .toUpperCase();

  const memberSplits: MemberSplitBreakdown[] = sortedMembers.map((member, idx) => {
    const itemSubtotal = subtotals[idx];
    const itemCount = itemAggByMember.get(member.id)?.count ?? 0;
    const feeShare = feeShares[idx] ?? 0;
    const taxShare = taxShares[idx] ?? 0;
    const totalPayable = itemSubtotal + feeShare + taxShare;
    const soloEquivalentEstimate =
      itemSubtotal > 0 ? itemSubtotal + soloFixedFeePerOrder + taxShare : 0;
    const estimatedSavings =
      itemSubtotal > 0 ? Math.max(0, soloEquivalentEstimate - totalPayable) : 0;
    const pickupToken = `${tokenPrefix}-${String(idx + 1).padStart(2, "0")}`;

    return {
      memberId: member.id,
      pickupToken,
      displayName: member.displayName,
      roomNumber: member.roomNumber,
      role: member.role,
      settled: member.settled,
      pickedUp: member.pickedUp,
      itemCount,
      itemSubtotal,
      feeShare,
      taxShare,
      totalPayable,
      soloEquivalentEstimate,
      estimatedSavings,
    };
  });

  const targetBudget = Math.max(100, config.targetBudget);
  const budgetProgressPercent = Math.min(
    100,
    Math.round((combinedSubtotal / targetBudget) * 100),
  );

  return {
    activeMemberCount,
    totalMemberCount: members.length,
    minParticipants,
    thresholdMet,
    totalItemCount,
    combinedSubtotal,
    baseDeliveryFee,
    platformFee,
    packagingFee,
    sharedFeesTotal,
    taxRatePercent: config.taxRateBps / 100,
    estimatedTax,
    grandTotal,
    soloCombinedFeesEstimate,
    estimatedTotalFeeSavings,
    estimatedSavingsPerMember,
    feeSharePerActiveMember: hasItems ? Math.round(sharedFeesTotal / activeMemberCount) : 0,
    targetBudget,
    budgetProgressPercent,
    memberSplits,
  };
}
