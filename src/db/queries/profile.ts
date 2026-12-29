import { desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { dailyWellness, workouts } from "@/db/schema";
import { todayIso } from "@/lib/date";
import {
  getEstimatorActivityBundle,
  getOrCreateProfile,
  getThresholdHistory,
} from "./settings";

export async function getProfilePageData() {
  const today = todayIso();
  const [profile, history, completedWorkouts, latestWeightRow, estimatorBundle] =
    await Promise.all([
      getOrCreateProfile(),
      getThresholdHistory(),
      db
        .select({ id: workouts.id })
        .from(workouts)
        .where(eq(workouts.status, "completed"))
        .all(),
      db
        .select({ weightKg: dailyWellness.weightKg, date: dailyWellness.date })
        .from(dailyWellness)
        .where(isNotNull(dailyWellness.weightKg))
        .orderBy(desc(dailyWellness.date))
        .limit(1)
        .get(),
      getEstimatorActivityBundle(),
    ]);

  const currentWeightKg = latestWeightRow?.weightKg ?? profile.weightKg;

  return {
    today,
    profile,
    history,
    currentWeightKg,
    latestWeightDate: latestWeightRow?.date ?? null,
    totalCompletedWorkouts: completedWorkouts.length,
    activities: estimatorBundle.activities,
    latestRestingHr: estimatorBundle.latestRestingHr,
  };
}
