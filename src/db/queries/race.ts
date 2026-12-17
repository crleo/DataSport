import { desc } from "drizzle-orm";
import { db } from "@/db";
import { racePlans, type RacePlanRow } from "@/db/schema";

export async function getRacePlansPageData(activeIdParam?: string): Promise<{
  plans: RacePlanRow[];
  activePlan: RacePlanRow | null;
}> {
  const plans = await db
    .select()
    .from(racePlans)
    .orderBy(desc(racePlans.createdAt))
    .all();

  const activePlan =
    (activeIdParam ? plans.find((p) => p.id === activeIdParam) : null) ??
    plans[0] ??
    null;

  return { plans, activePlan };
}
