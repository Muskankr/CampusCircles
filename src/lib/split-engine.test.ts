import assert from "node:assert/strict";
import test from "node:test";
import { allocateIntegerShares, calculateCircleTotals } from "./split-engine";
import type { CircleCartItemDTO, CircleMemberDTO } from "./types";

const baseConfig = {
  baseDeliveryFee: 49,
  platformFee: 10,
  packagingFee: 15,
  taxRateBps: 500, // 5%
  targetBudget: 600,
  minParticipants: 3,
};

const makeMember = (
  id: string,
  displayName: string,
  role: "CAPTAIN" | "MEMBER" = "MEMBER",
  joinedAt = "2026-12-01T14:00:00.000Z",
): CircleMemberDTO => ({
  id,
  circleId: "c1",
  displayName,
  roomNumber: "B-204",
  role,
  upiHandle: null,
  settled: false,
  pickedUp: false,
  joinedAt,
});

const makeItem = (
  id: string,
  memberId: string,
  unitPrice: number,
  quantity = 1,
): CircleCartItemDTO => ({
  id,
  circleId: "c1",
  memberId,
  menuItemId: `menu-${id}`,
  itemName: `Dish ${id}`,
  category: "Mains",
  isVeg: true,
  unitPrice,
  quantity,
  notes: null,
});

test("allocateIntegerShares preserves exact sum without rounding drift", () => {
  const shares = allocateIntegerShares(74, [1, 1, 1]);
  assert.equal(shares.reduce((a, b) => a + b, 0), 74);
  assert.deepEqual(shares, [25, 25, 24]);

  const taxShares = allocateIntegerShares(31, [239, 199, 169]);
  assert.equal(taxShares.reduce((a, b) => a + b, 0), 31);
});

test("empty cart produces zero fees, zero tax, zero savings, and unmet threshold", () => {
  const members = [makeMember("m1", "Aarav", "CAPTAIN")];
  const totals = calculateCircleTotals(members, [], baseConfig);

  assert.equal(totals.combinedSubtotal, 0);
  assert.equal(totals.sharedFeesTotal, 0);
  assert.equal(totals.estimatedTax, 0);
  assert.equal(totals.grandTotal, 0);
  assert.equal(totals.estimatedTotalFeeSavings, 0);
  assert.equal(totals.thresholdMet, false);
  assert.equal(totals.memberSplits[0]?.totalPayable, 0);
});

test("3 active members meet threshold, split fixed fees equally, and reconcile grandTotal", () => {
  const members = [
    makeMember("m1", "Rohan", "CAPTAIN", "2026-12-01T14:00:00.000Z"),
    makeMember("m2", "Ananya", "MEMBER", "2026-12-01T14:02:00.000Z"),
    makeMember("m3", "Kabir", "MEMBER", "2026-12-01T14:04:00.000Z"),
    makeMember("m4", "Lurker", "MEMBER", "2026-12-01T14:05:00.000Z"),
  ];

  const items = [
    makeItem("i1", "m1", 239, 1),
    makeItem("i2", "m2", 199, 1),
    makeItem("i3", "m3", 169, 2),
  ];

  const totals = calculateCircleTotals(members, items, baseConfig);

  assert.equal(totals.activeMemberCount, 3);
  assert.equal(totals.totalMemberCount, 4);
  assert.equal(totals.thresholdMet, true);
  assert.equal(totals.combinedSubtotal, 239 + 199 + 338);
  assert.equal(totals.sharedFeesTotal, 74);

  const sumMemberPayable = totals.memberSplits.reduce((acc, m) => acc + m.totalPayable, 0);
  assert.equal(sumMemberPayable, totals.grandTotal);

  const lurker = totals.memberSplits.find((m) => m.memberId === "m4");
  assert.equal(lurker?.totalPayable, 0);
  assert.equal(lurker?.feeShare, 0);

  // Solo baseline: 3 * 74 = 222 vs shared 74 => estimated savings 148
  assert.equal(totals.estimatedTotalFeeSavings, 148);
});

test("single ordering member yields zero fee savings and thresholdMet false when minParticipants=2", () => {
  const members = [makeMember("m1", "Aarav", "CAPTAIN")];
  const items = [makeItem("i1", "m1", 250, 1)];
  const totals = calculateCircleTotals(members, items, {
    ...baseConfig,
    minParticipants: 2,
  });

  assert.equal(totals.activeMemberCount, 1);
  assert.equal(totals.thresholdMet, false);
  assert.equal(totals.estimatedTotalFeeSavings, 0);
  assert.equal(totals.memberSplits[0]?.estimatedSavings, 0);
});

test("deterministic pickup tokens assign Captain -01 and members sequentially", () => {
  const members = [
    makeMember("m2", "Ananya", "MEMBER", "2026-12-01T14:02:00.000Z"),
    makeMember("m1", "Rohan", "CAPTAIN", "2026-12-01T14:00:00.000Z"),
    makeMember("m3", "Kabir", "MEMBER", "2026-12-01T14:04:00.000Z"),
  ];
  const items = [makeItem("i1", "m1", 200), makeItem("i2", "m2", 180)];
  const totals = calculateCircleTotals(members, items, {
    ...baseConfig,
    circleCode: "H4BIRY",
  });

  assert.equal(totals.memberSplits[0]?.memberId, "m1");
  assert.equal(totals.memberSplits[0]?.pickupToken, "H4B-01");
  assert.equal(totals.memberSplits[1]?.pickupToken, "H4B-02");
  assert.equal(totals.memberSplits[2]?.pickupToken, "H4B-03");
});

test("rounding & asymmetric subtotals across 7 participants reconcile exact grandTotal", () => {
  const members = Array.from({ length: 7 }, (_, idx) =>
    makeMember(
      `m${idx + 1}`,
      `Student ${idx + 1}`,
      idx === 0 ? "CAPTAIN" : "MEMBER",
      `2026-12-01T14:0${idx}:00.000Z`,
    ),
  );
  const prices = [53, 97, 149, 211, 307, 419, 503];
  const items = members.map((m, idx) => makeItem(`i${idx + 1}`, m.id, prices[idx], 1));

  const totals = calculateCircleTotals(members, items, {
    circleCode: "RND007",
    baseDeliveryFee: 61,
    platformFee: 11,
    packagingFee: 29,
    taxRateBps: 1800, // 18% GST unusual edge case
    targetBudget: 1500,
    minParticipants: 4,
  });

  const sumPayable = totals.memberSplits.reduce((s, m) => s + m.totalPayable, 0);
  const sumFee = totals.memberSplits.reduce((s, m) => s + m.feeShare, 0);
  const sumTax = totals.memberSplits.reduce((s, m) => s + m.taxShare, 0);

  assert.equal(sumFee, totals.sharedFeesTotal);
  assert.equal(sumTax, totals.estimatedTax);
  assert.equal(sumPayable, totals.grandTotal);
  assert.equal(totals.thresholdMet, true);
});

test("unusual zero-fee configuration produces zero fee shares and zero fee savings", () => {
  const members = [
    makeMember("m1", "Rohan", "CAPTAIN", "2026-12-01T14:00:00.000Z"),
    makeMember("m2", "Ananya", "MEMBER", "2026-12-01T14:02:00.000Z"),
  ];
  const items = [makeItem("i1", "m1", 250, 1), makeItem("i2", "m2", 150, 2)];

  const totals = calculateCircleTotals(members, items, {
    baseDeliveryFee: 0,
    platformFee: 0,
    packagingFee: 0,
    taxRateBps: 500,
    targetBudget: 500,
    minParticipants: 2,
  });

  assert.equal(totals.sharedFeesTotal, 0);
  assert.equal(totals.estimatedTotalFeeSavings, 0);
  assert.equal(
    totals.memberSplits.reduce((s, m) => s + m.totalPayable, 0),
    totals.grandTotal,
  );
});

test("defensive handling ignores zero-quantity or negative-price items", () => {
  const members = [makeMember("m1", "Rohan", "CAPTAIN")];
  const items = [
    makeItem("i1", "m1", 200, 0),
    makeItem("i2", "m1", -50, 2),
  ];
  const totals = calculateCircleTotals(members, items, baseConfig);
  assert.equal(totals.combinedSubtotal, 0);
  assert.equal(totals.grandTotal, 0);
  assert.equal(totals.activeMemberCount, 0);
});
