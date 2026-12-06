import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getCircleDetailByCode,
  isCircleAcceptingEdits,
  normalizeCircleCode,
} from "@/lib/circle-service";
import { prisma } from "@/lib/db";

const updateItemSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(20),
  actorMemberId: z.string().trim().min(1, "Participant identity is required"),
});

const deleteItemSchema = z.object({
  actorMemberId: z.string().trim().min(1, "Participant identity is required"),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string; itemId: string }> },
) {
  try {
    const { code, itemId } = await context.params;
    const normalized = normalizeCircleCode(code);
    const body = await req.json().catch(() => null);
    const parsed = updateItemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Quantity must be between 0 and 20." },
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

      const existingItem = await tx.circleCartItem.findFirst({
        where: { id: itemId, circleId: circle.id },
      });

      if (!existingItem) {
        return { error: "Cart item not found.", status: 404 as const };
      }

      if (existingItem.memberId !== actor.id && actor.role !== "CAPTAIN") {
        return {
          error: "Only the item owner or Circle Captain can modify this item.",
          status: 403 as const,
        };
      }

      if (parsed.data.quantity === 0) {
        await tx.circleCartItem.delete({ where: { id: existingItem.id } });
      } else {
        await tx.circleCartItem.update({
          where: { id: existingItem.id },
          data: { quantity: parsed.data.quantity },
        });
      }

      return { ok: true as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    const updated = await getCircleDetailByCode(normalized);
    return NextResponse.json({ circle: updated });
  } catch (error) {
    console.error("Failed to update item:", error);
    return NextResponse.json(
      { error: "Unable to update cart item." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ code: string; itemId: string }> },
) {
  try {
    const { code, itemId } = await context.params;
    const normalized = normalizeCircleCode(code);
    const body = await req.json().catch(() => null);
    const parsed = deleteItemSchema.safeParse(body);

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

      const existingItem = await tx.circleCartItem.findFirst({
        where: { id: itemId, circleId: circle.id },
      });

      if (!existingItem) {
        return { error: "Cart item not found.", status: 404 as const };
      }

      if (existingItem.memberId !== actor.id && actor.role !== "CAPTAIN") {
        return {
          error: "Only the item owner or Circle Captain can remove this item.",
          status: 403 as const,
        };
      }

      await tx.circleCartItem.delete({ where: { id: existingItem.id } });
      return { ok: true as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    const updated = await getCircleDetailByCode(normalized);
    return NextResponse.json({ circle: updated });
  } catch (error) {
    console.error("Failed to remove item:", error);
    return NextResponse.json(
      { error: "Unable to remove cart item." },
      { status: 500 },
    );
  }
}
