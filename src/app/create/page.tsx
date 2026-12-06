import { CreateCircleClient } from "@/components/CreateCircleClient";
import { listCampusGates } from "@/lib/circle-service";
import { getSwiggyAdapter } from "@/lib/swiggy/adapter";

export const dynamic = "force-dynamic";

export default async function CreateCirclePage() {
  const [gates, restaurants] = await Promise.all([
    listCampusGates(),
    getSwiggyAdapter().listRestaurants(),
  ]);

  return <CreateCircleClient gates={gates} restaurants={restaurants} />;
}
