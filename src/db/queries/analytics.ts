import { and, asc, desc, eq, gte, inArray, lte, or } from "drizzle-orm";
import { db } from "@/db";
import {
  dailyWellness,
  injuryLogs,
  workouts,
  workoutStreams,
  type WorkoutRow,
} from "@/db/schema";
import { addDays, todayIso } from "@/lib/date";
import type { WorkoutCurvesData, WorkoutStreamsData } from "@/lib/schemas/workout";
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
  buildLoadRecoveryCorrelation,
  buildRecoverySeries,
  computeRecoveryOverview,
} from "@/lib/physiology/recovery";
import {
  aggregateBikeMmp,
  aggregateBikeScatter,
  aggregateDistributionBins,
  aggregateFatigueDecay,
  aggregateRunPaceCurve,
  aggregateRunScatter,
  computeWorkoutCurves,
  parseCurvesFromAnalytics,
} from "@/lib/physiology/curves";
import {
  computeThresholdSuggestions,
  detectInterferenceConflicts,
} from "@/lib/physiology/records";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import { computeRedsRadar } from "@/lib/nutrition/reds-radar";
import { computeDejForDateRange } from "./nutrition";
import { getOrCreateProfile, getThresholdHistory } from "./settings";

export async function getAnalyticsPageData(rangeParam?: string) {
  const today = todayIso();
  const historyDays = rangeParam === "180d" ? 180 : rangeParam === "28d" ? 28 : 90;
  const fetchStart = addDays(today, -(historyDays + 60));
  const fetchEnd = addDays(today, 14);
  const wellnessStart = addDays(today, -(historyDays + 28));
  const annualStart = addDays(today, -364);

  const [
    profile,
    thresholdHistory,
    windowWorkouts,
    allEnduranceCompleted,
    wellnessHistory,
    dej14,
    injuries,
    annualWorkouts,
  ] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
    db
      .select()
      .from(workouts)
      .where(and(gte(workouts.date, fetchStart), lte(workouts.date, fetchEnd)))
      .orderBy(asc(workouts.date))
      .all(),
    db
      .select()
      .from(workouts)
      .where(
        and(
          eq(workouts.status, "completed"),
          or(eq(workouts.sport, "run"), eq(workouts.sport, "bike"))
        )
      )
      .orderBy(asc(workouts.date))
      .all(),
    db
      .select()
      .from(dailyWellness)
      .where(and(gte(dailyWellness.date, wellnessStart), lte(dailyWellness.date, today)))
      .orderBy(asc(dailyWellness.date))
      .all(),
    computeDejForDateRange(addDays(today, -13), today),
    db
      .select()
      .from(injuryLogs)
      .orderBy(desc(injuryLogs.date), desc(injuryLogs.createdAt))
      .limit(50)
      .all(),
    db
      .select({
        id: workouts.id,
        date: workouts.date,
        sport: workouts.sport,
        title: workouts.title,
        durationSec: workouts.durationSec,
        distanceM: workouts.distanceM,
        tss: workouts.tss,
      })
      .from(workouts)
      .where(
        and(
          eq(workouts.status, "completed"),
          gte(workouts.date, annualStart),
          lte(workouts.date, today)
        )
      )
      .orderBy(asc(workouts.date))
      .all(),
  ]);

  const from14 = addDays(today, -14);
  const recentWellness = wellnessHistory.filter((w) => w.date >= from14);

  // Resolve curves from cached analyticsJson (v4) or lazily compute from streams for instant display
  const missingIds: string[] = [];
  const cachedCurves = new Map<string, WorkoutCurvesData>();

  for (const w of allEnduranceCompleted) {
    const c = parseCurvesFromAnalytics(w.analyticsJson);
    if (c && w.analyticsVersion >= WORKOUT_ANALYTICS_VERSION) {
      cachedCurves.set(w.id, c);
    } else {
      missingIds.push(w.id);
    }
  }

  if (missingIds.length > 0) {
    const streamRows = await db
      .select()
      .from(workoutStreams)
      .where(inArray(workoutStreams.workoutId, missingIds.slice(-120)))
      .all();

    const streamById = new Map<string, WorkoutStreamsData>();
    for (const row of streamRows) {
      try {
        streamById.set(row.workoutId, JSON.parse(row.streamsJson) as WorkoutStreamsData);
      } catch {
        // skip malformed
      }
    }

    for (const w of allEnduranceCompleted) {
      if (cachedCurves.has(w.id)) continue;
      const st = streamById.get(w.id);
      if (st) {
        cachedCurves.set(w.id, computeWorkoutCurves({ sport: w.sport, streams: st }));
      }
    }
  }

  const withCurves: Array<{ workout: WorkoutRow; curves: WorkoutCurvesData }> =
    allEnduranceCompleted.map((w) => ({
      workout: w,
      curves: cachedCurves.get(w.id) ?? {},
    }));

  const pmc = computePmcSeries({
    workouts: windowWorkouts,
    today,
    historyDays,
    projectionDays: 14,
  });

  const zones = {
    d7: computeZoneDistribution(windowWorkouts, today, 7),
    d28: computeZoneDistribution(windowWorkouts, today, 28),
    d90: computeZoneDistribution(windowWorkouts, today, 90),
  };

  const weeklyVolume = computeWeeklyVolume(windowWorkouts, today, 10);
  const foster = computeFosterMonotony(windowWorkouts, today);
  const load3d7 = computeLoad3d(windowWorkouts, today, 7);
  const load3d28 = computeLoad3d(windowWorkouts, today, 28);
  const decoupling = extractDecouplingHistory(windowWorkouts, 12);
  const thresholdSuggestions = computeThresholdSuggestions(windowWorkouts, profile);
  const interferenceConflicts = detectInterferenceConflicts(windowWorkouts);
  const runLab = extractRunLabSeries(windowWorkouts, today, historyDays);
  const bikeLab = extractBikeLabSeries(windowWorkouts, today, historyDays, profile.weightKg);

  const validRunDur = runLab
    .map((p) => p.durabilityScore)
    .filter((v): v is number => v != null);
  const avgRunDurability =
    validRunDur.length > 0
      ? validRunDur.reduce((a, b) => a + b, 0) / validRunDur.length
      : null;

  const currentThresholds = resolveThresholdsAtDate(today, thresholdHistory, profile);

  const runPaceModel = aggregateRunPaceCurve(withCurves, today, historyDays, avgRunDurability);
  const runPaceBins = aggregateDistributionBins(withCurves, today, historyDays, "run", currentThresholds);
  const runScatter = aggregateRunScatter(withCurves, today, historyDays);
  const runFatigueDecay = aggregateFatigueDecay(withCurves, today, historyDays, "run");

  const bikePowerModel = aggregateBikeMmp(withCurves, today, historyDays, profile.weightKg);
  const bikePowerBins = aggregateDistributionBins(withCurves, today, historyDays, "bike", currentThresholds);
  const bikeScatter = aggregateBikeScatter(withCurves, today, historyDays);
  const bikeFatigueDecay = aggregateFatigueDecay(withCurves, today, historyDays, "bike");

  const outdatedAnalyticsCount = windowWorkouts.filter(
    (w) => w.status === "completed" && w.analyticsVersion < WORKOUT_ANALYTICS_VERSION
  ).length;

  const redsRadar = computeRedsRadar({
    profile,
    elapsedDaysDej: dej14.days,
    recentWellness,
    tsb: pmc.current.tsb,
    acwr: pmc.current.acwr,
  });

  const recoveryOverview = computeRecoveryOverview(wellnessHistory, today);
  const recoverySeries = buildRecoverySeries({
    wellnessRows: wellnessHistory,
    workouts: windowWorkouts,
    today,
    historyDays,
  });
  const loadRecovery = buildLoadRecoveryCorrelation(recoverySeries);

  return {
    today,
    historyDays,
    profileThresholds: currentThresholds,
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
    runPaceModel,
    runPaceBins,
    runScatter,
    runFatigueDecay,
    bikePowerModel,
    bikePowerBins,
    bikeScatter,
    bikeFatigueDecay,
    outdatedAnalyticsCount,
    recoveryOverview,
    recoverySeries,
    loadRecovery,
    injuries,
    annualWorkouts,
  };
}
