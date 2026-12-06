import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCircleDetailByCode, normalizeCircleCode } from "@/lib/circle-service";
import { prisma } from "@/lib/db";

const lockSchema = z.object({
  action: z.enum(["LOCK", "REOPEN", "EXTEND"]).default("LOCK"),
  memberId: z.string().trim().min(1, "Captain identity is required"),
  extendMinutes: z.coerce.number().int().min(5).max(60).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const normalized = normalizeCircleCode(code);
    const body = await req.json().catch(() => null);
    const parsed = lockSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lock request." },
        { status: 400 },
      );
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const circle = await tx.circle.findUnique({
        where: { code: normalized },
        include: { members: true, items: true },
      });

      if (!circle) {
        return { error: "Circle not found.", status: 404 as const };
      }

      const actor = circle.members.find((m) => m.id === parsed.data.memberId);
      if (!actor || actor.role !== "CAPTAIN") {
        return {
          error: "Only the Circle Captain can lock, reopen, or extend this circle.",
          status: 403 as const,
        };
      }

      if (parsed.data.action === "EXTEND") {
        const mins = parsed.data.extendMinutes ?? 15;
        const baseTime = Math.max(Date.now(), circle.cutoffAt.getTime());
        await tx.circle.update({
          where: { id: circle.id },
          data: {
            status: "OPEN",
            orderStage: "COLLECTING",
            cutoffAt: new Date(baseTime + mins * 60 * 1000),
          },
        });
        return { ok: true as const };
      }

      if (parsed.data.action === "LOCK") {
        if (circle.items.length === 0) {
          return {
            error: "Add at least one item to the circle before locking.",
            status: 400 as const,
          };
        }
        await tx.circle.update({
          where: { id: circle.id },
          data: {
            status: "LOCKED",
            orderStage:
              circle.orderStage === "COLLECTING"
                ? "BATCH_LOCKED"
                : circle.orderStage,
          },
        });
        return { ok: true as const };
      }

      // REOPEN
      const nextCutoff =
        circle.cutoffAt.getTime() <= Date.now()
          ? new Date(Date.now() + 15 * 60 * 1000)
          : circle.cutoffAt;

      await tx.circle.update({
        where: { id: circle.id },
        data: {
          status: "OPEN",
          orderStage: "COLLECTING",
          cutoffAt: nextCutoff,
        },
      });
      return { ok: true as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    const updated = await getCircleDetailByCode(normalized);
    return NextResponse.json({ circle: updated });
  } catch (error) {
    console.error("Failed to update circle lock:", error);
    return NextResponse.json(
      { error: "Unable to update circle status." },
      { status: 500 },
    );
  }
}
