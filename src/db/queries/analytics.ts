import { and, asc, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { dailyWellness, workouts } from "@/db/schema";
import { addDays, todayIso } from "@/lib/date";
import {
  computeFosterMonotony,
  computeLoad3d,
  computePmcSeries,
  computeWeeklyVolume,
  computeZoneDistribution,
  extractDecouplingHistory,
} from "@/lib/physiology/analytics";
import { WORKOUT_ANALYTICS_VERSION } from "@/lib/physiology/metrics";
import {
  extractBikeLabSeries,
  extractRunLabSeries,
} from "@/lib/physiology/labs";
import {
  computeThresholdSuggestions,
  detectInterferenceConflicts,
} from "@/lib/physiology/records";
import { computeRedsRadar } from "@/lib/nutrition/reds-radar";
import { computeDejForDateRange } from "./nutrition";
import { getOrCreateProfile } from "./settings";

export async function getAnalyticsPageData(rangeParam?: string) {
  const today = todayIso();
  const historyDays = rangeParam === "180d" ? 180 : rangeParam === "28d" ? 28 : 90;
  const fetchStart = addDays(today, -(historyDays + 60));
  const fetchEnd = addDays(today, 14);

  const [profile, allWorkouts, recentWellness, dej14] = await Promise.all([
    getOrCreateProfile(),
    db
      .select()
      .from(workouts)
      .where(and(gte(workouts.date, fetchStart), lte(workouts.date, fetchEnd)))
      .orderBy(asc(workouts.date))
      .all(),
    db
      .select()
      .from(dailyWellness)
      .where(and(gte(dailyWellness.date, addDays(today, -14)), lte(dailyWellness.date, today)))
      .orderBy(asc(dailyWellness.date))
      .all(),
    computeDejForDateRange(addDays(today, -13), today),
  ]);

  const pmc = computePmcSeries({
    workouts: allWorkouts,
    today,
    historyDays,
    projectionDays: 14,
  });

  const zones = {
    d7: computeZoneDistribution(allWorkouts, today, 7),
    d28: computeZoneDistribution(allWorkouts, today, 28),
    d90: computeZoneDistribution(allWorkouts, today, 90),
  };

  const weeklyVolume = computeWeeklyVolume(allWorkouts, today, 10);
  const foster = computeFosterMonotony(allWorkouts, today);
  const load3d7 = computeLoad3d(allWorkouts, today, 7);
  const load3d28 = computeLoad3d(allWorkouts, today, 28);
  const decoupling = extractDecouplingHistory(allWorkouts, 12);
  const thresholdSuggestions = computeThresholdSuggestions(allWorkouts, profile);
  const interferenceConflicts = detectInterferenceConflicts(allWorkouts);
  const runLab = extractRunLabSeries(allWorkouts, today, historyDays);
  const bikeLab = extractBikeLabSeries(allWorkouts, today, historyDays, profile.weightKg);
  const outdatedAnalyticsCount = allWorkouts.filter(
    (w) => w.status === "completed" && w.analyticsVersion < WORKOUT_ANALYTICS_VERSION
  ).length;

  const redsRadar = computeRedsRadar({
    profile,
    elapsedDaysDej: dej14.days,
    recentWellness,
    tsb: pmc.current.tsb,
    acwr: pmc.current.acwr,
  });

  return {
    today,
    historyDays,
    pmc,
    zones,
    weeklyVolume,
    foster,
    load3d7,
    load3d28,
    decoupling,
    thresholdSuggestions,
    interferenceConflicts,
    redsRadar,
    runLab,
    bikeLab,
    outdatedAnalyticsCount,
  };
}
