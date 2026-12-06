export type MealType = "LUNCH" | "SNACKS" | "DINNER" | "LATE_NIGHT";

export type CircleStatus = "OPEN" | "LOCKED";

export type OrderLifecycleStage =
  | "COLLECTING"
  | "BATCH_LOCKED"
  | "SIMULATED_SYNCED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "AT_GATE"
  | "COMPLETED";

export type MemberRole = "CAPTAIN" | "MEMBER";

export interface DemoMenuItem {
  id: string;
  name: string;
  description: string;
  category: string;
  price: number; // integer INR
  isVeg: boolean;
  popular?: boolean;
  prepTag?: string;
}

export interface DemoRestaurant {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  etaMins: number;
  priceForTwo: number;
  distanceKm: number;
  baseDeliveryFee: number;
  packagingFee: number;
  tags: string[];
  accentColor: string;
  isSampleData: true;
  menu: DemoMenuItem[];
}

export interface CampusGateDTO {
  id: string;
  campusName: string;
  hostelName: string;
  gateLabel: string;
  landmark: string;
  walkTimeMins: number;
  isSample: boolean;
}

export interface CircleCartItemDTO {
  id: string;
  circleId: string;
  memberId: string;
  menuItemId: string;
  itemName: string;
  category: string;
  isVeg: boolean;
  unitPrice: number;
  quantity: number;
  notes: string | null;
}

export interface CircleMemberDTO {
  id: string;
  circleId: string;
  displayName: string;
  roomNumber: string;
  role: MemberRole;
  upiHandle: string | null;
  settled: boolean;
  pickedUp: boolean;
  joinedAt: string;
}

export interface MemberSplitBreakdown {
  memberId: string;
  pickupToken: string;
  displayName: string;
  roomNumber: string;
  role: MemberRole;
  settled: boolean;
  pickedUp: boolean;
  itemCount: number;
  itemSubtotal: number;
  feeShare: number;
  taxShare: number;
  totalPayable: number;
  soloEquivalentEstimate: number;
  estimatedSavings: number;
}

export interface CircleTotalsBreakdown {
  activeMemberCount: number;
  totalMemberCount: number;
  minParticipants: number;
  thresholdMet: boolean;
  totalItemCount: number;
  combinedSubtotal: number;
  baseDeliveryFee: number;
  platformFee: number;
  packagingFee: number;
  sharedFeesTotal: number;
  taxRatePercent: number;
  estimatedTax: number;
  grandTotal: number;
  soloCombinedFeesEstimate: number;
  estimatedTotalFeeSavings: number;
  estimatedSavingsPerMember: number;
  feeSharePerActiveMember: number;
  targetBudget: number;
  budgetProgressPercent: number;
  memberSplits: MemberSplitBreakdown[];
}

export interface CircleDetailDTO {
  id: string;
  code: string;
  title: string;
  mealType: MealType;
  hostelGateId: string;
  hostelGate: CampusGateDTO;
  restaurantId: string;
  restaurantName: string;
  cuisine: string;
  captainName: string;
  status: CircleStatus;
  orderStage: OrderLifecycleStage;
  cutoffAt: string;
  minParticipants: number;
  targetBudget: number;
  baseDeliveryFee: number;
  platformFee: number;
  packagingFee: number;
  taxRateBps: number;
  isSample: boolean;
  createdAt: string;
  members: CircleMemberDTO[];
  items: CircleCartItemDTO[];
  totals: CircleTotalsBreakdown;
}

export interface CircleSummaryDTO {
  id: string;
  code: string;
  title: string;
  mealType: MealType;
  status: CircleStatus;
  orderStage: OrderLifecycleStage;
  cutoffAt: string;
  minParticipants: number;
  thresholdMet: boolean;
  restaurantId: string;
  restaurantName: string;
  cuisine: string;
  captainName: string;
  targetBudget: number;
  isSample: boolean;
  hostelGate: CampusGateDTO;
  participantCount: number;
  activeParticipantCount: number;
  combinedSubtotal: number;
  estimatedTotalFeeSavings: number;
  estimatedSavingsPerMember: number;
}

export interface CampusInsightsDTO {
  totals: {
    totalCircles: number;
    sampleCircles: number;
    userCreatedCircles: number;
    openCircles: number;
    lockedCircles: number;
    totalParticipations: number;
    avgOrderingMembersPerBatch: number;
    avgBasketSubtotal: number;
  };
  cuisines: Array<{ cuisine: string; circleCount: number; itemCount: number }>;
  mealTypes: Array<{ mealType: MealType; circleCount: number; subtotal: number }>;
  priceBands: Array<{ band: string; itemCount: number; sharePercent: number }>;
  gates: Array<{
    gateId: string;
    hostelName: string;
    gateLabel: string;
    circleCount: number;
    totalParticipants: number;
  }>;
  orderingWindows: Array<{
    windowLabel: string;
    mealType: MealType;
    dbCircleCount: number;
    simulatedDemandIndex: number;
    isSimulatedBaseline: true;
  }>;
  simulatedTrends: Array<{
    dayLabel: string;
    simulatedBatches: number;
    simulatedAvgGroupSize: number;
    isSimulated: true;
  }>;
  unmetDemandOpportunities: Array<{
    title: string;
    mealType: MealType;
    gateLabel: string;
    reason: string;
    opportunityType: "GAP_WINDOW" | "BELOW_THRESHOLD" | "PRICE_SWEET_SPOT";
  }>;
  provenance: {
    sampleNote: string;
    primaryValidationStatus: string;
    privacyNote: string;
    calculationMethodology: string;
  };
}
