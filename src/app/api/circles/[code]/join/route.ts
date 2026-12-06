import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getCircleDetailByCode,
  isCircleAcceptingEdits,
  normalizeCircleCode,
} from "@/lib/circle-service";
import { prisma } from "@/lib/db";

const joinSchema = z.object({
  displayName: z.string().trim().min(2, "Enter your name (min 2 chars)").max(40),
  roomNumber: z.string().trim().min(1, "Enter your room or wing").max(24),
  upiHandle: z.string().trim().max(50).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const normalized = normalizeCircleCode(code);
    const body = await req.json().catch(() => null);
    const parsed = joinSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid participant details." },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingCircle = await tx.circle.findUnique({
        where: { code: normalized },
        include: { members: true },
      });

      if (!existingCircle) {
        return { error: "Circle not found.", status: 404 as const };
      }

      const inputName = parsed.data.displayName.toLowerCase();
      const inputRoom = parsed.data.roomNumber.toLowerCase();

      const matchedMember = existingCircle.members.find(
        (m) =>
          m.displayName.trim().toLowerCase() === inputName &&
          m.roomNumber.trim().toLowerCase() === inputRoom,
      );

      if (matchedMember) {
        return { memberId: matchedMember.id, rejoined: true };
      }

      const editCheck = isCircleAcceptingEdits(existingCircle);
      if (!editCheck.ok) {
        return { error: editCheck.reason!, status: 409 as const };
      }

      const createdMember = await tx.circleMember.create({
        data: {
          circleId: existingCircle.id,
          displayName: parsed.data.displayName,
          roomNumber: parsed.data.roomNumber,
          role: "MEMBER",
          upiHandle: parsed.data.upiHandle?.trim() || null,
          settled: false,
          pickedUp: false,
        },
      });

      return { memberId: createdMember.id, rejoined: false };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const updatedCircle = await getCircleDetailByCode(normalized);
    return NextResponse.json(
      {
        circle: updatedCircle,
        memberId: result.memberId,
        rejoined: result.rejoined,
      },
      { status: result.rejoined ? 200 : 201 },
    );
  } catch (error) {
    console.error("Failed to join circle:", error);
    return NextResponse.json(
      { error: "Unable to join circle right now." },
      { status: 500 },
    );
  }
}
