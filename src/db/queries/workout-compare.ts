import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { workouts } from "@/db/schema";
import { rankComparableWorkouts } from "@/lib/physiology/workout-compare";
import { getWorkoutAnalysisData } from "./workout-detail";

export async function getWorkoutComparePageData(idA?: string, idB?: string) {
  const recentCompleted = await db
    .select()
    .from(workouts)
    .where(eq(workouts.status, "completed"))
    .orderBy(desc(workouts.date), desc(workouts.startedAt))
    .limit(120)
    .all();

  const resolvedAId = idA || recentCompleted[0]?.id || null;
  const sessionA = resolvedAId ? await getWorkoutAnalysisData(resolvedAId) : null;

  const suggestions = sessionA
    ? rankComparableWorkouts(sessionA.workout, recentCompleted, 8)
    : [];

  const resolvedBId = idB || suggestions[0]?.id || null;
  const sessionB =
    resolvedBId && resolvedBId !== resolvedAId
      ? await getWorkoutAnalysisData(resolvedBId)
      : null;

  const sameSportOptions = sessionA
    ? recentCompleted.filter(
        (w) => w.sport === sessionA.workout.sport && w.id !== sessionA.workout.id
      )
    : recentCompleted;

  return {
    sessionA,
    sessionB,
    suggestions,
    recentCompleted,
    sameSportOptions,
  };
}
