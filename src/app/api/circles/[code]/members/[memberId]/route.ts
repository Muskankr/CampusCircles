import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getCircleDetailByCode,
  isCircleAcceptingEdits,
  normalizeCircleCode,
} from "@/lib/circle-service";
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

const leaveCircleSchema = z.object({
  actorMemberId: z.string().trim().min(1, "Participant identity is required"),
});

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

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ code: string; memberId: string }> },
) {
  try {
    const { code, memberId } = await context.params;
    const normalized = normalizeCircleCode(code);
    const body = await req.json().catch(() => null);
    const parsed = leaveCircleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Participant identity is required." },
        { status: 400 },
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const circle = await tx.circle.findUnique({
        where: { code: normalized },
        include: { members: true },
      });

      if (!circle) {
        return { error: "Circle not found.", status: 404 as const };
      }

      const editCheck = isCircleAcceptingEdits(circle);
      if (!editCheck.ok) {
        return { error: editCheck.reason!, status: 409 as const };
      }

      const actor = circle.members.find((m) => m.id === parsed.data.actorMemberId);
      if (!actor) {
        return { error: "Participant not found in this circle.", status: 403 as const };
      }

      const target = circle.members.find((m) => m.id === memberId);
      if (!target) {
        return { error: "Participant not found.", status: 404 as const };
      }

      if (target.role === "CAPTAIN") {
        return {
          error: "The Circle Captain cannot leave an active batch.",
          status: 409 as const,
        };
      }

      if (target.id !== actor.id && actor.role !== "CAPTAIN") {
        return {
          error: "Only the participant themselves or the Captain can remove a member.",
          status: 403 as const,
        };
      }

      await tx.circleMember.delete({ where: { id: target.id } });
      return { ok: true as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    const updated = await getCircleDetailByCode(normalized);
    return NextResponse.json({ circle: updated });
  } catch (error) {
    console.error("Failed to remove participant:", error);
    return NextResponse.json(
      { error: "Unable to leave circle right now." },
      { status: 500 },
    );
  }
}
