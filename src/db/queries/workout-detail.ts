import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { workouts, workoutStreams } from "@/db/schema";
import { addDays } from "@/lib/date";
import type { WorkoutAnalyticsData, WorkoutStreamsData } from "@/lib/schemas/workout";
import { getOrCreateProfile, getThresholdHistory } from "./settings";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import {
  computeNgpSecKm,
  computeNormalizedPower,
  computeWorkoutAnalytics,
  resolveWorkoutTss,
  WORKOUT_ANALYTICS_VERSION,
} from "@/lib/physiology/metrics";
import { computeInternalWorkoutEnergy } from "@/lib/nutrition/dej-engine";
import { computeAutoSplits, deriveStrideStreamM } from "@/lib/physiology/biomechanics";
import { detectAutoIntervals } from "@/lib/physiology/laps";
import {
  buildSessionDiagnosis,
  computeSameSportBaseline28d,
  parseWorkoutAnalytics,
} from "@/lib/physiology/labs";

export async function getWorkoutAnalysisData(workoutId: string) {
  const workout = await db
    .select()
    .from(workouts)
    .where(eq(workouts.id, workoutId))
    .get();

  if (!workout) return null;

  const from28d = addDays(workout.date, -28);
  const [profile, history, streamRow, recentPeers] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
    db
      .select()
      .from(workoutStreams)
      .where(eq(workoutStreams.workoutId, workout.id))
      .get(),
    db
      .select()
      .from(workouts)
      .where(
        and(
          eq(workouts.status, "completed"),
          eq(workouts.sport, workout.sport),
          gte(workouts.date, from28d),
          lte(workouts.date, workout.date)
        )
      )
      .all(),
  ]);

  let streams: WorkoutStreamsData | null = null;
  if (streamRow?.streamsJson) {
    try {
      streams = JSON.parse(streamRow.streamsJson) as WorkoutStreamsData;
    } catch {
      streams = null;
    }
  }

  const thresholds = resolveThresholdsAtDate(workout.date, history, profile);
  const resolvedNgp =
    workout.sport === "run" && streams?.speed
      ? computeNgpSecKm(streams.speed, streams.elev, streams.t) ?? workout.ngpSecKm
      : workout.ngpSecKm;
  const resolvedNp =
    workout.sport === "bike" && streams?.power
      ? computeNormalizedPower(streams.power, streams.t) ?? workout.normalizedPowerW
      : workout.normalizedPowerW;

  let analytics: WorkoutAnalyticsData | null = parseWorkoutAnalytics(workout.analyticsJson);
  if (
    !analytics ||
    analytics.version < WORKOUT_ANALYTICS_VERSION ||
    !analytics.biomechanics
  ) {
    analytics = computeWorkoutAnalytics({
      sport: workout.sport,
      durationSec: workout.durationSec ?? workout.plannedDurationSec ?? 0,
      distanceM: workout.distanceM,
      avgHr: workout.avgHr,
      avgPaceSecKm: workout.avgPaceSecKm,
      ngpSecKm: resolvedNgp,
      avgPowerW: workout.avgPowerW,
      normalizedPowerW: resolvedNp,
      avgCadence: workout.avgCadence,
      weightKg: profile.weightKg,
      streams,
      thresholds,
    });
  }

  if (!analytics.tssCandidates) {
    const tssRes = resolveWorkoutTss({
      sport: workout.sport,
      durationSec: workout.durationSec ?? workout.plannedDurationSec ?? 0,
      movingDurationSec: workout.movingDurationSec,
      distanceM: workout.distanceM,
      avgHr: workout.avgHr,
      avgPaceSecKm: workout.avgPaceSecKm,
      ngpSecKm: resolvedNgp,
      avgPowerW: workout.avgPowerW,
      normalizedPowerW: resolvedNp,
      streams,
      thresholds,
      preferredSource: analytics.tssSourceLocked ? analytics.tssSource : null,
      manualTss: analytics.tssSource === "manual" ? workout.tss : null,
    });
    analytics = {
      ...analytics,
      tssSource: analytics.tssSource ?? tssRes.source ?? undefined,
      tssCandidates: tssRes.candidates,
    };
  }

  if (!analytics.energy || (workout.sport === "run" && analytics.energy.sportSteps == null)) {
    const energy = computeInternalWorkoutEnergy({
      sport: workout.sport,
      date: workout.date,
      title: workout.title,
      durationSec: workout.durationSec ?? workout.plannedDurationSec ?? 0,
      movingDurationSec: workout.movingDurationSec,
      distanceM: workout.distanceM ?? workout.plannedDistanceM,
      elevationGainM: workout.elevationGainM ?? workout.plannedElevationM,
      avgHr: workout.avgHr,
      avgPowerW: workout.avgPowerW,
      workKj: workout.workKj,
      avgCadence: workout.avgCadence,
      preservedFitSteps:
        analytics.energy?.sportStepsSource === "fit_strides"
          ? analytics.energy.sportSteps
          : null,
      rpe: workout.rpe,
      strengthSetsJson: workout.strengthSetsJson,
      streams,
      profile,
    });
    if (energy) analytics = { ...analytics, energy };
  }

  // Ensure strideLengthM stream is populated for charting if computable
  let enrichedStreams = streams;
  if (streams && workout.sport === "run" && !streams.strideLengthM) {
    const derived = deriveStrideStreamM(streams, workout.sport);
    if (derived.source !== "none") {
      enrichedStreams = { ...streams, strideLengthM: derived.values };
    }
  }

  const autoSplits = computeAutoSplits(enrichedStreams, workout.sport);
  const autoIntervals = detectAutoIntervals(enrichedStreams, workout.sport, thresholds);
  const watchLaps = enrichedStreams?.laps ?? [];
  const baseline28d = computeSameSportBaseline28d(workout, recentPeers, profile.weightKg);
  const diagnosis = buildSessionDiagnosis(workout, analytics, baseline28d);

  return {
    workout,
    analytics,
    streams: enrichedStreams,
    autoSplits,
    autoIntervals,
    watchLaps,
    baseline28d,
    diagnosis,
    thresholds,
  };
}
