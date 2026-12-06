import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getCircleDetailByCode,
  isCircleAcceptingEdits,
  normalizeCircleCode,
} from "@/lib/circle-service";
import { prisma } from "@/lib/db";
import { getSwiggyAdapter } from "@/lib/swiggy/adapter";

const addItemSchema = z.object({
  memberId: z.string().trim().min(1, "Select who is ordering this item"),
  menuItemId: z.string().trim().min(1, "Select a valid menu item"),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  notes: z.string().trim().max(120).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const normalized = normalizeCircleCode(code);
    const body = await req.json().catch(() => null);
    const parsed = addItemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid item payload." },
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

      const member = circle.members.find((m) => m.id === parsed.data.memberId);
      if (!member) {
        return {
          error: "Join the circle as a participant before adding items.",
          status: 403 as const,
        };
      }

      const restaurant = await getSwiggyAdapter().getRestaurantById(circle.restaurantId);
      const menuItem = restaurant?.menu.find((m) => m.id === parsed.data.menuItemId);

      if (!menuItem) {
        return {
          error: "Menu item not found for this circle's restaurant.",
          status: 404 as const,
        };
      }

      const existing = await tx.circleCartItem.findUnique({
        where: {
          circleId_memberId_menuItemId: {
            circleId: circle.id,
            memberId: member.id,
            menuItemId: menuItem.id,
          },
        },
      });

      if (existing) {
        const nextQty = Math.min(20, existing.quantity + parsed.data.quantity);
        await tx.circleCartItem.update({
          where: { id: existing.id },
          data: {
            quantity: nextQty,
            notes: parsed.data.notes ?? existing.notes,
          },
        });
      } else {
        await tx.circleCartItem.create({
          data: {
            circleId: circle.id,
            memberId: member.id,
            menuItemId: menuItem.id,
            itemName: menuItem.name,
            category: menuItem.category,
            isVeg: menuItem.isVeg,
            unitPrice: menuItem.price,
            quantity: parsed.data.quantity,
            notes: parsed.data.notes ?? null,
          },
        });
      }

      return { ok: true as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    const updated = await getCircleDetailByCode(normalized);
    return NextResponse.json({ circle: updated }, { status: 201 });
  } catch (error) {
    console.error("Failed to add item to circle:", error);
    return NextResponse.json(
      { error: "Unable to add item right now." },
      { status: 500 },
    );
  }
}
