import { NextRequest, NextResponse } from "next/server";
import { getCircleDetailByCode } from "@/lib/circle-service";
import { getSwiggyAdapter } from "@/lib/swiggy/adapter";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const circle = await getCircleDetailByCode(code);

    if (!circle) {
      return NextResponse.json(
        { error: "No circle found with that invite code." },
        { status: 404 },
      );
    }

    const restaurant = await getSwiggyAdapter().getRestaurantById(circle.restaurantId);
    return NextResponse.json({
      circle,
      restaurant,
    });
  } catch (error) {
    console.error("Failed to fetch circle:", error);
    return NextResponse.json(
      { error: "Unable to load circle details." },
      { status: 500 },
    );
  }
}
