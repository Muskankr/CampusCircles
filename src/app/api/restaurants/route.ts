import { NextResponse } from "next/server";
import {
  getSwiggyAdapter,
  getSwiggyIntegrationStatus,
} from "@/lib/swiggy/adapter";

export async function GET() {
  try {
    const adapter = getSwiggyAdapter();
    const integrationStatus = getSwiggyIntegrationStatus();
    const restaurants = await adapter.listRestaurants();
    return NextResponse.json({
      mode: adapter.mode,
      integrationStatus,
      restaurants,
    });
  } catch (error) {
    console.error("Failed to fetch demo restaurants:", error);
    return NextResponse.json(
      { error: "Unable to load restaurant catalogue." },
      { status: 500 },
    );
  }
}
