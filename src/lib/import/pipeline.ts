import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { workouts, workoutStreams } from "@/db/schema";
import { getOrCreateProfile, getThresholdHistory } from "@/db/queries/settings";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import {
  computeBikeTss,
  computeHrTss,
  computeNgpSecKm,
  computeNormalizedPower,
  computeRunTss,
  computeTrimp,
  computeWorkoutAnalytics,
  WORKOUT_ANALYTICS_VERSION,
} from "@/lib/physiology/metrics";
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

export async function ingestParsedActivity(
  activity: ParsedActivity,
  meta: {
    source: "fit" | "gpx" | "tcx" | "strava";
    fileHash?: string | null;
    externalId?: string | null;
  }
): Promise<ImportOutcome> {
  // Check exact hash across all workouts first
  if (meta.fileHash) {
    const byHash = await db
      .select()
      .from(workouts)
      .where(eq(workouts.fileHash, meta.fileHash))
      .get();
    if (byHash) {
      return {
        ok: true,
        status: "duplicate",
        message: `Séance déjà importée (${byHash.title}, ${byHash.date}).`,
        workoutId: byHash.id,
      };
    }
  }

  const sameDay = await db
    .select()
    .from(workouts)
    .where(eq(workouts.date, activity.date))
    .all();

  const dup = findDuplicateWorkout(activity, sameDay, {
    fileHash: meta.fileHash,
    externalId: meta.externalId,
  });
  if (dup) {
    return {
      ok: true,
      status: "duplicate",
      message: `Doublon ignoré (${dup.title}, ${dup.date}).`,
      workoutId: dup.id,
    };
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

  let tss: number | null = null;
  let intensityFactor: number | null = null;
  if (activity.sport === "bike" && (npW ?? activity.avgPowerW)) {
    const r = computeBikeTss(
      activity.durationSec,
      (npW ?? activity.avgPowerW)!,
      thresholds.bikeLt2Watts
    );
    tss = r.tss;
    intensityFactor = r.intensityFactor;
  } else if (activity.sport === "run" && (ngpSecKm ?? avgPaceSecKm)) {
    const r = computeRunTss(
      activity.durationSec,
      (ngpSecKm ?? avgPaceSecKm)!,
      thresholds.runLt2PaceSec
    );
    tss = r.tss;
    intensityFactor = r.intensityFactor;
  } else if (activity.avgHr) {
    const lt2 =
      activity.sport === "bike" ? thresholds.bikeLt2Hr : thresholds.runLt2Hr;
    const r = computeHrTss(activity.durationSec, activity.avgHr, lt2);
    tss = r.tss;
    intensityFactor = r.intensityFactor;
  }

  const trimp = activity.avgHr
    ? computeTrimp(
        activity.durationSec,
        activity.avgHr,
        thresholds.restingHr,
        thresholds.maxHr,
        profile.sex
      )
    : null;

  const analytics = computeWorkoutAnalytics({
    sport: activity.sport,
    durationSec: activity.durationSec,
    avgHr: activity.avgHr,
    streams: activity.streams,
    thresholds,
  });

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
        caloriesKcal: activity.caloriesKcal,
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
        caloriesKcal: activity.caloriesKcal,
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
