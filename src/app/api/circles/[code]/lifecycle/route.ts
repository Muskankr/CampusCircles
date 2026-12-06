import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCircleDetailByCode, normalizeCircleCode } from "@/lib/circle-service";
import { prisma } from "@/lib/db";

const lifecycleSchema = z.object({
  memberId: z.string().trim().min(1, "Captain identity is required"),
  stage: z.enum([
    "BATCH_LOCKED",
    "SIMULATED_SYNCED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "AT_GATE",
    "COMPLETED",
  ]),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const normalized = normalizeCircleCode(code);
    const body = await req.json().catch(() => null);
    const parsed = lifecycleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lifecycle stage." },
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

      const actor = circle.members.find((m) => m.id === parsed.data.memberId);
      if (!actor || actor.role !== "CAPTAIN") {
        return {
          error: "Only the Circle Captain can update the simulated delivery stage.",
          status: 403 as const,
        };
      }

      if (circle.status !== "LOCKED") {
        return {
          error: "Lock the circle before advancing the simulated order lifecycle.",
          status: 409 as const,
        };
      }

      await tx.circle.update({
        where: { id: circle.id },
        data: { orderStage: parsed.data.stage },
      });

      return { ok: true as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    const updated = await getCircleDetailByCode(normalized);
    return NextResponse.json({ circle: updated });
  } catch (error) {
    console.error("Failed to update simulated order lifecycle:", error);
    return NextResponse.json(
      { error: "Unable to update lifecycle stage." },
      { status: 500 },
    );
  }
}
