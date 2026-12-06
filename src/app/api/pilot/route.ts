import { NextResponse } from "next/server";
import { listCampusGates } from "@/lib/circle-service";
import { getPilotTelemetry } from "@/lib/pilot-service";

export async function GET() {
  try {
    const [telemetry, gates] = await Promise.all([
      getPilotTelemetry(),
      listCampusGates(),
    ]);
    return NextResponse.json({ telemetry, gates });
  } catch (error) {
    console.error("Failed to fetch pilot telemetry:", error);
    return NextResponse.json(
      { error: "Unable to load Pilot Command Center telemetry." },
      { status: 500 },
    );
  }
}
