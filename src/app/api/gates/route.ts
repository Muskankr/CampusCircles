import { NextResponse } from "next/server";
import { listCampusGates } from "@/lib/circle-service";

export async function GET() {
  try {
    const gates = await listCampusGates();
    return NextResponse.json({ gates });
  } catch (error) {
    console.error("Failed to fetch campus gates:", error);
    return NextResponse.json(
      { error: "Unable to load campus gates." },
      { status: 500 },
    );
  }
}
