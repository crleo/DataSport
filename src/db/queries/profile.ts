import { desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { dailyWellness, workouts } from "@/db/schema";
import {
  computeThresholdSuggestions,
  extractPersonalRecords,
} from "@/lib/physiology/records";
import { todayIso } from "@/lib/date";
import { getOrCreateProfile, getThresholdHistory } from "./settings";

export async function getProfilePageData() {
  const today = todayIso();
  const [profile, history, completedWorkouts, latestWeightRow] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
    db
      .select()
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
  ]);

  const records = extractPersonalRecords(completedWorkouts);
  const suggestions = computeThresholdSuggestions(completedWorkouts, profile);
  const currentWeightKg = latestWeightRow?.weightKg ?? profile.weightKg;

  return {
    today,
    profile,
    history,
    records,
    suggestions,
    currentWeightKg,
    latestWeightDate: latestWeightRow?.date ?? null,
    totalCompletedWorkouts: completedWorkouts.length,
  };
}
