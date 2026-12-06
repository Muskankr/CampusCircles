import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCircleDetailByCode, normalizeCircleCode } from "@/lib/circle-service";
import { prisma } from "@/lib/db";

const memberPatchSchema = z
  .object({
    settled: z.boolean().optional(),
    pickedUp: z.boolean().optional(),
  })
  .refine(
    (data) => data.settled !== undefined || data.pickedUp !== undefined,
    "Provide settled or pickedUp status to update.",
  );

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string; memberId: string }> },
) {
  try {
    const { code, memberId } = await context.params;
    const normalized = normalizeCircleCode(code);
    const body = await req.json().catch(() => null);
    const parsed = memberPatchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid participant update." },
        { status: 400 },
      );
    }

    const circle = await prisma.circle.findUnique({
      where: { code: normalized },
      select: { id: true, status: true },
    });

    if (!circle) {
      return NextResponse.json({ error: "Circle not found." }, { status: 404 });
    }

    const member = await prisma.circleMember.findFirst({
      where: { id: memberId, circleId: circle.id },
    });

    if (!member) {
      return NextResponse.json({ error: "Participant not found." }, { status: 404 });
    }

    if (parsed.data.pickedUp !== undefined && circle.status !== "LOCKED") {
      return NextResponse.json(
        { error: "Lock the batch before marking hostel gate pickups." },
        { status: 409 },
      );
    }

    await prisma.circleMember.update({
      where: { id: member.id },
      data: {
        ...(parsed.data.settled !== undefined ? { settled: parsed.data.settled } : {}),
        ...(parsed.data.pickedUp !== undefined ? { pickedUp: parsed.data.pickedUp } : {}),
      },
    });

    const updated = await getCircleDetailByCode(normalized);
    return NextResponse.json({ circle: updated });
  } catch (error) {
    console.error("Failed to update participant:", error);
    return NextResponse.json(
      { error: "Unable to update participant status." },
      { status: 500 },
    );
  }
}
