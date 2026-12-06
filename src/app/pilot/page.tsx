import { PilotCommandClient } from "@/components/PilotCommandClient";
import { listCampusGates } from "@/lib/circle-service";
import { getPilotTelemetry } from "@/lib/pilot-service";

export const dynamic = "force-dynamic";

export default async function PilotCommandPage() {
  const [telemetry, gates] = await Promise.all([
    getPilotTelemetry(),
    listCampusGates(),
  ]);
  return <PilotCommandClient initialTelemetry={telemetry} gates={gates} />;
}
