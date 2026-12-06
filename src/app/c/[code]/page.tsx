import Link from "next/link";
import { CircleRoomClient } from "@/components/CircleRoomClient";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getCircleDetailByCode } from "@/lib/circle-service";
import { getSwiggyAdapter } from "@/lib/swiggy/adapter";

export const dynamic = "force-dynamic";

export default async function CircleRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const circle = await getCircleDetailByCode(code);

  if (!circle) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Card className="p-8">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#C85A05]">
            Code: {code.toUpperCase()}
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-[#1C1917]">
            Circle not found
          </h1>
          <p className="mt-2 text-sm text-[#575049]">
            Double-check the 6-character invite code with your hostelmate or browse active batches on Campus Hub.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/">
              <Button variant="primary">Back to Campus Hub</Button>
            </Link>
            <Link href="/create">
              <Button variant="outline">Create New Circle</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const restaurant = await getSwiggyAdapter().getRestaurantById(circle.restaurantId);

  return (
    <CircleRoomClient
      initialCircle={circle}
      restaurant={restaurant}
      justCreated={sp.created === "1"}
    />
  );
}
