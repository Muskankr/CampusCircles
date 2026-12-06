import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  generateUniqueCircleCode,
  listCircleSummaries,
  serializeCircleDetail,
} from "@/lib/circle-service";
import { prisma } from "@/lib/db";
import { getSwiggyAdapter } from "@/lib/swiggy/adapter";

const createCircleSchema = z.object({
  title: z.string().trim().min(3, "Circle title must be at least 3 characters").max(64),
  mealType: z.enum(["LUNCH", "SNACKS", "DINNER", "LATE_NIGHT"]),
  hostelGateId: z.string().trim().min(1, "Select a hostel drop gate"),
  restaurantId: z.string().trim().min(1, "Select a restaurant"),
  cutoffMinutes: z.coerce.number().int().min(10, "Minimum cutoff is 10 minutes").max(180, "Maximum cutoff is 180 minutes"),
  minParticipants: z.coerce.number().int().min(1, "Minimum participants is 1").max(10).default(2),
  targetBudget: z.coerce.number().int().min(200, "Target budget must be at least ₹200").max(10000),
  captainName: z.string().trim().min(2, "Enter your name").max(40),
  captainRoom: z.string().trim().min(1, "Enter your hostel/room number").max(24),
  captainUpi: z.string().trim().max(50).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") ?? undefined;
    const gateId = searchParams.get("gateId") ?? undefined;
    const q = searchParams.get("q") ?? undefined;

    const circles = await listCircleSummaries({ status, gateId, q });
    return NextResponse.json({ circles });
  } catch (error) {
    console.error("Failed to list circles:", error);
    return NextResponse.json(
      { error: "Unable to load active circles." },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createCircleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid circle details.",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const input = parsed.data;

    const gate = await prisma.campusGate.findUnique({
      where: { id: input.hostelGateId },
    });
    if (!gate) {
      return NextResponse.json(
        { error: "Selected hostel gate was not found." },
        { status: 404 },
      );
    }

    const restaurant = await getSwiggyAdapter().getRestaurantById(input.restaurantId);
    if (!restaurant) {
      return NextResponse.json(
        { error: "Selected restaurant was not found in catalogue." },
        { status: 404 },
      );
    }

    const code = await generateUniqueCircleCode();
    const cutoffAt = new Date(Date.now() + input.cutoffMinutes * 60 * 1000);

    const created = await prisma.$transaction(async (tx) => {
      const circle = await tx.circle.create({
        data: {
          code,
          title: input.title,
          mealType: input.mealType,
          hostelGateId: gate.id,
          restaurantId: restaurant.id,
          restaurantName: restaurant.name,
          cuisine: restaurant.cuisine,
          captainName: input.captainName,
          status: "OPEN",
          orderStage: "COLLECTING",
          cutoffAt,
          minParticipants: input.minParticipants,
          targetBudget: input.targetBudget,
          baseDeliveryFee: restaurant.baseDeliveryFee,
          platformFee: 10,
          packagingFee: restaurant.packagingFee,
          taxRateBps: 500,
          isSample: false,
        },
      });

      const captain = await tx.circleMember.create({
        data: {
          circleId: circle.id,
          displayName: input.captainName,
          roomNumber: input.captainRoom,
          role: "CAPTAIN",
          upiHandle: input.captainUpi?.trim() || null,
          settled: false,
          pickedUp: false,
        },
      });

      const fullCircle = await tx.circle.findUniqueOrThrow({
        where: { id: circle.id },
        include: {
          hostelGate: true,
          members: true,
          items: true,
        },
      });

      return { fullCircle, captainId: captain.id };
    });

    return NextResponse.json(
      {
        circle: serializeCircleDetail(created.fullCircle),
        memberId: created.captainId,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Failed to create circle:", error);
    return NextResponse.json(
      { error: "Unable to create circle right now." },
      { status: 500 },
    );
  }
}
