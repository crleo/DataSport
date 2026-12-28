import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { workouts, workoutStreams } from "@/db/schema";
import { addDays } from "@/lib/date";
import type { WorkoutAnalyticsData, WorkoutStreamsData } from "@/lib/schemas/workout";
import { getOrCreateProfile, getThresholdHistory } from "./settings";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import {
  computeWorkoutAnalytics,
  WORKOUT_ANALYTICS_VERSION,
} from "@/lib/physiology/metrics";
import { computeAutoSplits, deriveStrideStreamM } from "@/lib/physiology/biomechanics";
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

  let analytics: WorkoutAnalyticsData | null = parseWorkoutAnalytics(workout.analyticsJson);
  if (
    !analytics ||
    analytics.version < WORKOUT_ANALYTICS_VERSION ||
    !analytics.biomechanics
  ) {
    const thresholds = resolveThresholdsAtDate(workout.date, history, profile);
    analytics = computeWorkoutAnalytics({
      sport: workout.sport,
      durationSec: workout.durationSec ?? workout.plannedDurationSec ?? 0,
      distanceM: workout.distanceM,
      avgHr: workout.avgHr,
      avgPaceSecKm: workout.avgPaceSecKm,
      ngpSecKm: workout.ngpSecKm,
      avgPowerW: workout.avgPowerW,
      normalizedPowerW: workout.normalizedPowerW,
      avgCadence: workout.avgCadence,
      weightKg: profile.weightKg,
      streams,
      thresholds,
    });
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
  const watchLaps = enrichedStreams?.laps ?? [];
  const baseline28d = computeSameSportBaseline28d(workout, recentPeers, profile.weightKg);
  const diagnosis = buildSessionDiagnosis(workout, analytics, baseline28d);

  return {
    workout,
    analytics,
    streams: enrichedStreams,
    autoSplits,
    watchLaps,
    baseline28d,
    diagnosis,
  };
}
