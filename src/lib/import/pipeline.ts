import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { workouts, workoutStreams } from "@/db/schema";
import { getOrCreateProfile, getThresholdHistory } from "@/db/queries/settings";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import {
  computeNgpSecKm,
  computeNormalizedPower,
  computeTrimp,
  computeWorkoutAnalytics,
  resolveWorkoutTss,
  WORKOUT_ANALYTICS_VERSION,
} from "@/lib/physiology/metrics";
import { computeInternalWorkoutEnergy } from "@/lib/nutrition/dej-engine";
import { computeFileHash, findDuplicateWorkout, findPlannedMatch } from "./dedup";
import { parseFitBuffer, unpackActivityBuffer } from "./fit-parser";
import { parseGpxXml, parseTcxXml } from "./xml-parser";
import type { ParsedActivity } from "./types";

export interface ImportOutcome {
  ok: boolean;
  status: "imported" | "merged" | "duplicate" | "error";
  message: string;
  workoutId?: string;
  error?: string;
}

function hasRicherFitData(activity: ParsedActivity): boolean {
  if (activity.sessionDynamics?.totalStrides && activity.sessionDynamics.totalStrides > 0) {
    return true;
  }
  const s = activity.streams;
  if (!s) return false;
  return Boolean(
    (s.strideLengthM && s.strideLengthM.some((v) => v != null)) ||
      (s.verticalOscCm && s.verticalOscCm.some((v) => v != null)) ||
      (s.verticalRatioPct && s.verticalRatioPct.some((v) => v != null)) ||
      (s.gctMs && s.gctMs.some((v) => v != null)) ||
      (s.lrBalancePct && s.lrBalancePct.some((v) => v != null)) ||
      (s.laps && s.laps.length > 0)
  );
}

export async function ingestParsedActivity(
  activity: ParsedActivity,
  meta: {
    source: "fit" | "gpx" | "tcx" | "strava";
    fileHash?: string | null;
    externalId?: string | null;
  }
): Promise<ImportOutcome> {
  // Check exact hash or same-day duplicate
  let existingDup = meta.fileHash
    ? await db
        .select()
        .from(workouts)
        .where(eq(workouts.fileHash, meta.fileHash))
        .get()
    : undefined;

  const sameDay = await db
    .select()
    .from(workouts)
    .where(eq(workouts.date, activity.date))
    .all();

  if (!existingDup) {
    existingDup =
      findDuplicateWorkout(activity, sameDay, {
        fileHash: meta.fileHash,
        externalId: meta.externalId,
      }) ?? undefined;
  }

  const [profile, history] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
  ]);
  const thresholds = resolveThresholdsAtDate(activity.date, history, profile);

  const npW =
    activity.sport === "bike" && activity.streams?.power
      ? computeNormalizedPower(activity.streams.power, activity.streams.t)
      : null;

  const ngpSecKm =
    activity.sport === "run" && activity.streams?.speed
      ? computeNgpSecKm(
          activity.streams.speed,
          activity.streams.elev,
          activity.streams.t
        )
      : null;

  const avgPaceSecKm =
    activity.sport === "run" &&
    activity.distanceM &&
    activity.distanceM > 100 &&
    activity.durationSec > 0
      ? Math.round((activity.durationSec / activity.distanceM) * 1000)
      : null;

  const analytics = computeWorkoutAnalytics({
    sport: activity.sport,
    durationSec: activity.durationSec,
    distanceM: activity.distanceM,
    avgHr: activity.avgHr,
    avgPaceSecKm,
    ngpSecKm,
    avgPowerW: activity.avgPowerW,
    normalizedPowerW: npW,
    avgCadence: activity.avgCadence,
    weightKg: profile.weightKg,
    streams: activity.streams,
    sessionDynamics: activity.sessionDynamics,
    thresholds,
  });

  const internalEnergy = computeInternalWorkoutEnergy({
    sport: activity.sport,
    date: activity.date,
    title: activity.title,
    durationSec: activity.durationSec,
    movingDurationSec: activity.movingDurationSec,
    distanceM: activity.distanceM,
    elevationGainM: activity.elevationGainM,
    avgHr: activity.avgHr,
    avgPowerW: activity.avgPowerW,
    workKj: activity.workKj,
    avgCadence: activity.avgCadence,
    fitTotalStrides: activity.sessionDynamics?.totalStrides ?? null,
    streams: activity.streams,
    profile,
  });
  if (internalEnergy) {
    analytics.energy = internalEnergy;
  }
  const resolvedCaloriesKcal = internalEnergy
    ? Math.round(internalEnergy.netKcal)
    : activity.caloriesKcal;

  const tssResolved = resolveWorkoutTss({
    sport: activity.sport,
    durationSec: activity.durationSec,
    movingDurationSec: activity.movingDurationSec,
    distanceM: activity.distanceM,
    avgHr: activity.avgHr,
    avgPaceSecKm,
    ngpSecKm,
    avgPowerW: activity.avgPowerW,
    normalizedPowerW: npW,
    streams: activity.streams,
    thresholds,
  });
  analytics.tssSource = tssResolved.source ?? undefined;
  analytics.tssCandidates = tssResolved.candidates;

  // If duplicate exists: allow enriching it when re-importing a .fit with biomechanics/v3 upgrade
  if (existingDup) {
    const canEnrich =
      meta.source === "fit" &&
      (existingDup.analyticsVersion < WORKOUT_ANALYTICS_VERSION || hasRicherFitData(activity));

    if (!canEnrich) {
      return {
        ok: true,
        status: "duplicate",
        message: `Séance déjà importée (${existingDup.title}, ${existingDup.date}).`,
        workoutId: existingDup.id,
      };
    }

    const now = new Date().toISOString();
    await db
      .update(workouts)
      .set({
        avgCadence: activity.avgCadence ?? existingDup.avgCadence,
        normalizedPowerW: npW ?? existingDup.normalizedPowerW,
        ngpSecKm: ngpSecKm ?? existingDup.ngpSecKm,
        avgPaceSecKm: avgPaceSecKm ?? existingDup.avgPaceSecKm,
        tss: tssResolved.tss ?? existingDup.tss,
        intensityFactor: tssResolved.intensityFactor ?? existingDup.intensityFactor,
        caloriesKcal: resolvedCaloriesKcal ?? existingDup.caloriesKcal,
        analyticsVersion: WORKOUT_ANALYTICS_VERSION,
        analyticsJson: JSON.stringify(analytics),
        updatedAt: now,
      })
      .where(eq(workouts.id, existingDup.id))
      .run();

    if (activity.streams && activity.streams.t.length > 1) {
      await db
        .insert(workoutStreams)
        .values({
          workoutId: existingDup.id,
          sampleCount: activity.streams.t.length,
          streamsJson: JSON.stringify(activity.streams),
        })
        .onConflictDoUpdate({
          target: workoutStreams.workoutId,
          set: {
            sampleCount: activity.streams.t.length,
            streamsJson: JSON.stringify(activity.streams),
          },
        })
        .run();
    }

    return {
      ok: true,
      status: "merged",
      message: `Séance « ${existingDup.title} » enrichie avec les métriques biomécaniques (.fit).`,
      workoutId: existingDup.id,
    };
  }

  const tss = tssResolved.tss;
  const intensityFactor = tssResolved.intensityFactor;

  const trimp = activity.avgHr
    ? computeTrimp(
        activity.durationSec,
        activity.avgHr,
        thresholds.restingHr,
        thresholds.maxHr,
        profile.sex
      )
    : null;

  const plannedMatch = findPlannedMatch(activity, sameDay);
  const now = new Date().toISOString();
  const workoutId = plannedMatch ? plannedMatch.id : crypto.randomUUID();

  if (plannedMatch) {
    await db
      .update(workouts)
      .set({
        startedAt: activity.startedAt,
        status: "completed",
        durationSec: activity.durationSec,
        movingDurationSec: activity.movingDurationSec,
        distanceM: activity.distanceM,
        elevationGainM: activity.elevationGainM,
        avgHr: activity.avgHr,
        maxHr: activity.maxHr,
        avgPowerW: activity.avgPowerW,
        normalizedPowerW: npW,
        workKj: activity.workKj,
        avgPaceSecKm,
        ngpSecKm,
        avgCadence: activity.avgCadence,
        tss,
        intensityFactor,
        trimp,
        caloriesKcal: resolvedCaloriesKcal,
        analyticsVersion: WORKOUT_ANALYTICS_VERSION,
        analyticsJson: JSON.stringify(analytics),
        source: meta.source,
        externalId: meta.externalId ?? null,
        fileHash: meta.fileHash ?? null,
        updatedAt: now,
      })
      .where(eq(workouts.id, plannedMatch.id))
      .run();
  } else {
    await db
      .insert(workouts)
      .values({
        id: workoutId,
        date: activity.date,
        startedAt: activity.startedAt,
        sport: activity.sport,
        status: "completed",
        title: activity.title,
        durationSec: activity.durationSec,
        movingDurationSec: activity.movingDurationSec,
        distanceM: activity.distanceM,
        elevationGainM: activity.elevationGainM,
        avgHr: activity.avgHr,
        maxHr: activity.maxHr,
        avgPowerW: activity.avgPowerW,
        normalizedPowerW: npW,
        workKj: activity.workKj,
        avgPaceSecKm,
        ngpSecKm,
        avgCadence: activity.avgCadence,
        tss,
        intensityFactor,
        trimp,
        caloriesKcal: resolvedCaloriesKcal,
        analyticsVersion: WORKOUT_ANALYTICS_VERSION,
        analyticsJson: JSON.stringify(analytics),
        source: meta.source,
        externalId: meta.externalId ?? null,
        fileHash: meta.fileHash ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  if (activity.streams && activity.streams.t.length > 1) {
    await db
      .insert(workoutStreams)
      .values({
        workoutId,
        sampleCount: activity.streams.t.length,
        streamsJson: JSON.stringify(activity.streams),
      })
      .onConflictDoUpdate({
        target: workoutStreams.workoutId,
        set: {
          sampleCount: activity.streams.t.length,
          streamsJson: JSON.stringify(activity.streams),
        },
      })
      .run();
  }

  return {
    ok: true,
    status: plannedMatch ? "merged" : "imported",
    message: plannedMatch
      ? `Fusionnée avec la séance planifiée « ${plannedMatch.title} » (${activity.date}).`
      : `Séance « ${activity.title} » importée (${activity.date}).`,
    workoutId,
  };
}

export async function importActivityFileBuffer(
  rawBuffer: Uint8Array,
  filename: string
): Promise<ImportOutcome> {
  try {
    const unpacked = unpackActivityBuffer(rawBuffer, filename);
    const fileHash = computeFileHash(unpacked.buffer);
    const baseTitle = unpacked.filename.replace(/\.(fit|gpx|tcx)$/i, "");

    let activity: ParsedActivity;
    if (unpacked.kind === "fit") {
      activity = parseFitBuffer(unpacked.buffer, baseTitle);
    } else if (unpacked.kind === "gpx") {
      const xml = new TextDecoder("utf-8").decode(unpacked.buffer);
      activity = parseGpxXml(xml, baseTitle);
    } else {
      const xml = new TextDecoder("utf-8").decode(unpacked.buffer);
      activity = parseTcxXml(xml, baseTitle);
    }

    return await ingestParsedActivity(activity, {
      source: unpacked.kind,
      fileHash,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de l'import.";
    return {
      ok: false,
      status: "error",
      message: msg,
      error: msg,
    };
  }
}
