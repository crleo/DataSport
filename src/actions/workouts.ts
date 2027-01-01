"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { workouts, workoutStreams, workoutTemplates } from "@/db/schema";
import { getOrCreateProfile, getThresholdHistory } from "@/db/queries/settings";
import {
  coachWorkoutImportSchema,
  strengthSetsArraySchema,
  workoutFormSchema,
  workoutStepsArraySchema,
  type TssSource,
  type WorkoutAnalyticsData,
  type WorkoutStreamsData,
} from "@/lib/schemas/workout";
import { normalizeRunCadenceSpm } from "@/lib/physiology/biomechanics";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import {
  computeBikeTss,
  computeHrTss,
  computeNgpSecKm,
  computeNormalizedPower,
  computeRunTss,
  computeSrpe,
  computeTrimp,
  computeWorkoutAnalytics,
  estimateWorkoutFromSteps,
  resolveWorkoutTss,
  WORKOUT_ANALYTICS_VERSION,
} from "@/lib/physiology/metrics";
import { computeInternalWorkoutEnergy } from "@/lib/nutrition/dej-engine";
import { refreshStravaWorkoutStreams } from "@/lib/import/strava";
import { addDays, getWeekDates } from "@/lib/date";
import type { SportType } from "@/lib/schemas/settings";

export type WorkoutActionResult = {
  ok: boolean;
  message: string;
  id?: string;
};

export async function upsertWorkoutAction(
  input: unknown
): Promise<WorkoutActionResult> {
  const parsed = workoutFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Séance invalide.",
    };
  }

  const d = parsed.data;
  const [profile, history] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
  ]);
  const thresholds = resolveThresholdsAtDate(d.date, history, profile);

  const steps = d.structure && d.structure.length > 0 ? d.structure : null;
  const strengthSets =
    d.strengthSets && d.strengthSets.length > 0 ? d.strengthSets : null;

  let plannedDurationSec = d.plannedDurationSec ?? null;
  let plannedDistanceM = d.plannedDistanceM ?? null;
  let plannedTss = d.plannedTss ?? null;

  if (steps) {
    const est = estimateWorkoutFromSteps(steps, d.sport, thresholds);
    if (!plannedDurationSec) plannedDurationSec = est.durationSec;
    if (!plannedDistanceM && est.distanceM > 0) plannedDistanceM = est.distanceM;
    if (!plannedTss) plannedTss = est.tss;
  }

  // Completed derived metrics
  const durationSec = d.durationSec ?? (d.status === "completed" ? plannedDurationSec : null);
  const distanceM = d.distanceM ?? (d.status === "completed" ? plannedDistanceM : null);
  const avgPaceSecKm =
    d.sport === "run" && durationSec && distanceM && distanceM > 100
      ? Math.round((durationSec / distanceM) * 1000)
      : null;

  let tss: number | null = null;
  let intensityFactor: number | null = null;
  let trimp: number | null = null;
  if (d.status === "completed" && durationSec && durationSec > 0) {
    if (d.sport === "bike" && d.avgPowerW) {
      const r = computeBikeTss(durationSec, d.avgPowerW, thresholds.bikeLt2Watts);
      tss = r.tss;
      intensityFactor = r.intensityFactor;
    } else if (d.sport === "run" && avgPaceSecKm) {
      const r = computeRunTss(durationSec, avgPaceSecKm, thresholds.runLt2PaceSec);
      tss = r.tss;
      intensityFactor = r.intensityFactor;
    } else if (d.avgHr) {
      const lt2 = d.sport === "bike" ? thresholds.bikeLt2Hr : thresholds.runLt2Hr;
      const r = computeHrTss(durationSec, d.avgHr, lt2);
      tss = r.tss;
      intensityFactor = r.intensityFactor;
    } else if (plannedTss) {
      tss = plannedTss;
    }
    if (d.avgHr) {
      trimp = computeTrimp(
        durationSec,
        d.avgHr,
        thresholds.restingHr,
        thresholds.maxHr,
        profile.sex
      );
    }
  }

  const srpe =
    durationSec && d.rpe ? computeSrpe(durationSec, d.rpe) : null;

  const analytics = computeWorkoutAnalytics({
    sport: d.sport,
    durationSec: durationSec ?? plannedDurationSec ?? 0,
    avgHr: d.avgHr,
    steps,
    strengthSets,
    thresholds,
  });

  const internalEnergy =
    d.status === "completed" && durationSec && durationSec > 0
      ? computeInternalWorkoutEnergy({
          sport: d.sport,
          date: d.date,
          title: d.title,
          durationSec,
          distanceM,
          elevationGainM: d.elevationGainM ?? null,
          avgHr: d.avgHr ?? null,
          avgPowerW: d.avgPowerW ?? null,
          rpe: d.rpe ?? null,
          strengthSetsJson: strengthSets ? JSON.stringify(strengthSets) : null,
          profile,
        })
      : null;
  if (internalEnergy) analytics.energy = internalEnergy;
  const computedCaloriesKcal = internalEnergy
    ? Math.round(internalEnergy.netKcal)
    : null;

  const now = new Date().toISOString();
  const id = d.id || crypto.randomUUID();

  if (d.id) {
    await db
      .update(workouts)
      .set({
        date: d.date,
        sport: d.sport,
        status: d.status,
        title: d.title,
        notes: d.notes ?? null,
        plannedDurationSec,
        plannedDistanceM,
        plannedElevationM: d.plannedElevationM ?? null,
        plannedTss,
        structureJson: steps ? JSON.stringify(steps) : null,
        durationSec,
        distanceM,
        elevationGainM: d.elevationGainM ?? null,
        avgHr: d.avgHr ?? null,
        avgPowerW: d.avgPowerW ?? null,
        avgPaceSecKm,
        tss,
        intensityFactor,
        trimp,
        rpe: d.rpe ?? null,
        srpe,
        ...(computedCaloriesKcal != null ? { caloriesKcal: computedCaloriesKcal } : {}),
        strengthSetsJson: strengthSets ? JSON.stringify(strengthSets) : null,
        analyticsVersion: WORKOUT_ANALYTICS_VERSION,
        analyticsJson: JSON.stringify(analytics),
        updatedAt: now,
      })
      .where(eq(workouts.id, d.id))
      .run();
  } else {
    await db
      .insert(workouts)
      .values({
        id,
        date: d.date,
        sport: d.sport,
        status: d.status,
        title: d.title,
        notes: d.notes ?? null,
        plannedDurationSec,
        plannedDistanceM,
        plannedElevationM: d.plannedElevationM ?? null,
        plannedTss,
        structureJson: steps ? JSON.stringify(steps) : null,
        durationSec,
        distanceM,
        elevationGainM: d.elevationGainM ?? null,
        avgHr: d.avgHr ?? null,
        avgPowerW: d.avgPowerW ?? null,
        avgPaceSecKm,
        tss,
        intensityFactor,
        trimp,
        rpe: d.rpe ?? null,
        srpe,
        ...(computedCaloriesKcal != null ? { caloriesKcal: computedCaloriesKcal } : {}),
        strengthSetsJson: strengthSets ? JSON.stringify(strengthSets) : null,
        analyticsVersion: WORKOUT_ANALYTICS_VERSION,
        analyticsJson: JSON.stringify(analytics),
        source: "manual",
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/nutrition");
  revalidatePath("/analytics");
  return { ok: true, message: d.id ? "Séance mise à jour." : "Séance créée.", id };
}

export async function deleteWorkoutAction(id: string): Promise<WorkoutActionResult> {
  await db.delete(workouts).where(eq(workouts.id, id)).run();
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/nutrition");
  revalidatePath("/analytics");
  return { ok: true, message: "Séance supprimée." };
}

export async function moveWorkoutDateAction(
  id: string,
  newDate: string
): Promise<WorkoutActionResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
    return { ok: false, message: "Date cible invalide." };
  }
  const row = await db.select().from(workouts).where(eq(workouts.id, id)).get();
  if (!row) return { ok: false, message: "Séance introuvable." };
  if (row.date === newDate) {
    return { ok: true, message: "Séance déjà à cette date.", id };
  }

  await db
    .update(workouts)
    .set({ date: newDate, updatedAt: new Date().toISOString() })
    .where(eq(workouts.id, id))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/nutrition");
  revalidatePath("/analytics");
  return { ok: true, message: `« ${row.title} » déplacée au ${newDate}.`, id };
}

export async function completeWorkoutQuickAction(
  id: string
): Promise<WorkoutActionResult> {
  const row = await db.select().from(workouts).where(eq(workouts.id, id)).get();
  if (!row) return { ok: false, message: "Séance introuvable." };

  const durationSec = row.durationSec ?? row.plannedDurationSec;
  const distanceM = row.distanceM ?? row.plannedDistanceM;
  const tss = row.tss ?? row.plannedTss;
  const avgPaceSecKm =
    row.avgPaceSecKm ??
    (row.sport === "run" && durationSec && distanceM && distanceM > 100
      ? Math.round((durationSec / distanceM) * 1000)
      : null);

  await db
    .update(workouts)
    .set({
      status: "completed",
      durationSec,
      movingDurationSec: row.movingDurationSec ?? durationSec,
      distanceM,
      tss,
      avgPaceSecKm,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(workouts.id, id))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/nutrition");
  revalidatePath("/analytics");
  return { ok: true, message: `« ${row.title} » marquée comme réalisée !`, id };
}

export async function duplicateWeekAction(
  sourceMondayIso: string
): Promise<WorkoutActionResult> {
  const weekDates = getWeekDates(sourceMondayIso);
  const rows = await db
    .select()
    .from(workouts)
    .where(and(gte(workouts.date, weekDates[0]), lte(workouts.date, weekDates[6])))
    .all();

  if (rows.length === 0) {
    return { ok: false, message: "Aucune séance à dupliquer cette semaine." };
  }

  const now = new Date().toISOString();
  for (const w of rows) {
    await db
      .insert(workouts)
      .values({
        id: crypto.randomUUID(),
        date: addDays(w.date, 7),
        sport: w.sport,
        status: "planned",
        title: w.title,
        notes: w.notes,
        plannedDurationSec: w.plannedDurationSec ?? w.durationSec,
        plannedDistanceM: w.plannedDistanceM ?? w.distanceM,
        plannedElevationM: w.plannedElevationM ?? w.elevationGainM,
        plannedTss: w.plannedTss ?? w.tss,
        structureJson: w.structureJson,
        strengthSetsJson: w.strengthSetsJson,
        source: "manual",
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  revalidatePath("/");
  revalidatePath("/calendar");
  return {
    ok: true,
    message: `${rows.length} séance(s) dupliquée(s) sur la semaine suivante.`,
  };
}

export async function saveTemplateAction(input: {
  name: string;
  sport: SportType;
  description?: string | null;
  structure?: unknown;
  strengthSets?: unknown;
}): Promise<WorkoutActionResult> {
  if (!input.name.trim()) return { ok: false, message: "Nom du modèle requis." };
  const steps = input.structure
    ? workoutStepsArraySchema.safeParse(input.structure)
    : null;
  const sets = input.strengthSets
    ? strengthSetsArraySchema.safeParse(input.strengthSets)
    : null;

  const profile = await getOrCreateProfile();
  const thresholds = resolveThresholdsAtDate(
    new Date().toISOString().slice(0, 10),
    [],
    profile
  );
  const est =
    steps?.success && steps.data.length > 0
      ? estimateWorkoutFromSteps(steps.data, input.sport, thresholds)
      : null;

  const id = crypto.randomUUID();
  await db
    .insert(workoutTemplates)
    .values({
      id,
      name: input.name.trim(),
      sport: input.sport,
      description: input.description?.trim() || null,
      estimatedDurationSec: est?.durationSec ?? null,
      estimatedDistanceM: est?.distanceM ?? null,
      estimatedTss: est?.tss ?? null,
      structureJson: steps?.success ? JSON.stringify(steps.data) : null,
      strengthSetsJson: sets?.success ? JSON.stringify(sets.data) : null,
    })
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Modèle de séance enregistré.", id };
}

export async function deleteTemplateAction(id: string): Promise<WorkoutActionResult> {
  await db.delete(workoutTemplates).where(eq(workoutTemplates.id, id)).run();
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Modèle supprimé." };
}

export async function importCoachWorkoutAction(
  rawJson: string
): Promise<WorkoutActionResult> {
  let obj: unknown;
  try {
    const cleaned = rawJson
      .replace(/^```(?:plansport-workout|json)?\s*/i, "")
      .replace(/```\s*$/i, "")
      .trim();
    obj = JSON.parse(cleaned);
  } catch {
    return { ok: false, message: "JSON invalide. Vérifiez le bloc ```plansport-workout." };
  }

  const parsed = coachWorkoutImportSchema.safeParse(obj);
  if (!parsed.success) {
    return {
      ok: false,
      message: `Schéma séance invalide : ${parsed.error.issues[0]?.message ?? ""}`,
    };
  }

  const d = parsed.data;
  const res = await upsertWorkoutAction({
    date: d.date,
    sport: d.sport,
    status: "planned",
    title: d.title,
    notes: d.notes ?? null,
    plannedDurationSec: d.plannedDurationSec ?? null,
    plannedDistanceM: d.plannedDistanceM ?? null,
    plannedTss: d.plannedTss ?? null,
    structure: d.structure ?? null,
    strengthSets: d.strengthSets ?? null,
  });

  if (res.ok && res.id) {
    await db
      .update(workouts)
      .set({ source: "ai_import" })
      .where(eq(workouts.id, res.id))
      .run();
  }
  return res;
}

/**
 * Recomputes v3 biomechanics, economy & durability analytics across all completed
 * workouts using their stored streams and historical thresholds.
 */
export async function recomputeHistoricalAnalyticsAction(): Promise<WorkoutActionResult> {
  const [profile, history, completed] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
    db.select().from(workouts).where(eq(workouts.status, "completed")).all(),
  ]);

  let updatedCount = 0;
  for (const w of completed) {
    const streamRow = await db
      .select({ streamsJson: workoutStreams.streamsJson })
      .from(workoutStreams)
      .where(eq(workoutStreams.workoutId, w.id))
      .get();

    let streams = null;
    if (streamRow?.streamsJson) {
      try {
        streams = JSON.parse(streamRow.streamsJson);
      } catch {
        streams = null;
      }
    }

    let steps = null;
    if (w.structureJson) {
      try {
        steps = JSON.parse(w.structureJson);
      } catch {
        steps = null;
      }
    }

    let strengthSets = null;
    if (w.strengthSetsJson) {
      try {
        strengthSets = JSON.parse(w.strengthSetsJson);
      } catch {
        strengthSets = null;
      }
    }

    let prevAnalytics: WorkoutAnalyticsData | null = null;
    if (w.analyticsJson) {
      try {
        prevAnalytics = JSON.parse(w.analyticsJson) as WorkoutAnalyticsData;
      } catch {
        prevAnalytics = null;
      }
    }

    const thresholds = resolveThresholdsAtDate(w.date, history, profile);
    const recomputedNp =
      w.sport === "bike" && streams?.power
        ? computeNormalizedPower(streams.power, streams.t)
        : w.normalizedPowerW;
    const recomputedNgp =
      w.sport === "run" && streams?.speed
        ? computeNgpSecKm(streams.speed, streams.elev, streams.t)
        : w.ngpSecKm;

    const normalizedAvgCadence =
      w.sport === "run" ? (normalizeRunCadenceSpm(w.avgCadence) ?? w.avgCadence) : w.avgCadence;
    const preservedFitSteps =
      prevAnalytics?.energy?.sportStepsSource === "fit_strides" &&
      prevAnalytics.energy.sportSteps != null &&
      prevAnalytics.energy.sportSteps > 0
        ? prevAnalytics.energy.sportSteps
        : null;

    const analytics = computeWorkoutAnalytics({
      sport: w.sport,
      durationSec: w.durationSec ?? w.plannedDurationSec ?? 0,
      distanceM: w.distanceM,
      avgHr: w.avgHr,
      avgPaceSecKm: w.avgPaceSecKm,
      ngpSecKm: recomputedNgp,
      avgPowerW: w.avgPowerW,
      normalizedPowerW: recomputedNp,
      avgCadence: normalizedAvgCadence,
      weightKg: profile.weightKg,
      streams,
      steps,
      strengthSets,
      thresholds,
    });

    const lockedSource = prevAnalytics?.tssSourceLocked ? prevAnalytics.tssSource : null;
    const tssRes = resolveWorkoutTss({
      sport: w.sport,
      durationSec: w.durationSec ?? w.plannedDurationSec ?? 0,
      movingDurationSec: w.movingDurationSec,
      distanceM: w.distanceM,
      avgHr: w.avgHr,
      avgPaceSecKm: w.avgPaceSecKm,
      ngpSecKm: recomputedNgp,
      avgPowerW: w.avgPowerW,
      normalizedPowerW: recomputedNp,
      streams,
      thresholds,
      preferredSource: lockedSource,
      manualTss: lockedSource === "manual" ? w.tss : null,
    });
    analytics.tssSource = tssRes.source ?? undefined;
    analytics.tssSourceLocked = Boolean(prevAnalytics?.tssSourceLocked);
    analytics.tssCandidates = tssRes.candidates;

    const internalEnergy = computeInternalWorkoutEnergy({
      sport: w.sport,
      date: w.date,
      title: w.title,
      durationSec: w.durationSec ?? w.plannedDurationSec ?? 0,
      movingDurationSec: w.movingDurationSec,
      distanceM: w.distanceM,
      elevationGainM: w.elevationGainM,
      avgHr: w.avgHr,
      avgPowerW: w.avgPowerW,
      workKj: w.workKj,
      avgCadence: normalizedAvgCadence,
      preservedFitSteps,
      rpe: w.rpe,
      strengthSetsJson: w.strengthSetsJson,
      streams,
      profile,
    });
    if (internalEnergy) analytics.energy = internalEnergy;

    await db
      .update(workouts)
      .set({
        ...(normalizedAvgCadence !== w.avgCadence ? { avgCadence: normalizedAvgCadence } : {}),
        normalizedPowerW: recomputedNp ?? w.normalizedPowerW,
        ngpSecKm: recomputedNgp ?? w.ngpSecKm,
        ...(tssRes.tss != null ? { tss: tssRes.tss, intensityFactor: tssRes.intensityFactor } : {}),
        ...(internalEnergy ? { caloriesKcal: Math.round(internalEnergy.netKcal) } : {}),
        analyticsVersion: WORKOUT_ANALYTICS_VERSION,
        analyticsJson: JSON.stringify(analytics),
      })
      .where(eq(workouts.id, w.id))
      .run();
    updatedCount += 1;
  }

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/nutrition");
  revalidatePath("/analytics");
  return {
    ok: true,
    message: `${updatedCount} séance(s) recalculée(s) (TSS + NGP 30s + calories + pas cadence + analyses).`,
  };
}

export async function setWorkoutRpeAction(
  workoutId: string,
  rpe: number
): Promise<WorkoutActionResult> {
  const cleanRpe = Math.round(rpe);
  if (!Number.isFinite(cleanRpe) || cleanRpe < 1 || cleanRpe > 10) {
    return { ok: false, message: "RPE invalide (1 à 10)." };
  }

  const existing = await db
    .select()
    .from(workouts)
    .where(eq(workouts.id, workoutId))
    .get();
  if (!existing) {
    return { ok: false, message: "Séance introuvable." };
  }

  const dur = existing.durationSec ?? existing.plannedDurationSec ?? 0;
  const srpe = dur > 0 ? computeSrpe(dur, cleanRpe) : null;

  await db
    .update(workouts)
    .set({
      rpe: cleanRpe,
      srpe,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(workouts.id, workoutId))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/analytics");
  revalidatePath(`/workouts/${workoutId}`);
  return { ok: true, message: `RPE ${cleanRpe}/10 enregistré.` };
}

/** Switches the active TSS calculation source (rTSS / pTSS / sTSS / hrTSS / manual) on a workout. */
export async function setWorkoutTssSourceAction(
  workoutId: string,
  source: TssSource,
  manualTss?: number | null
): Promise<WorkoutActionResult> {
  const existing = await db
    .select()
    .from(workouts)
    .where(eq(workouts.id, workoutId))
    .get();
  if (!existing) {
    return { ok: false, message: "Séance introuvable." };
  }

  const [profile, history, streamRow] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
    db
      .select({ streamsJson: workoutStreams.streamsJson })
      .from(workoutStreams)
      .where(eq(workoutStreams.workoutId, workoutId))
      .get(),
  ]);

  let streams: WorkoutStreamsData | null = null;
  if (streamRow?.streamsJson) {
    try {
      streams = JSON.parse(streamRow.streamsJson) as WorkoutStreamsData;
    } catch {
      streams = null;
    }
  }

  const thresholds = resolveThresholdsAtDate(existing.date, history, profile);
  const ngpSecKm =
    existing.sport === "run" && streams?.speed
      ? computeNgpSecKm(streams.speed, streams.elev, streams.t)
      : existing.ngpSecKm;
  const normalizedPowerW =
    existing.sport === "bike" && streams?.power
      ? computeNormalizedPower(streams.power, streams.t)
      : existing.normalizedPowerW;

  const tssRes = resolveWorkoutTss({
    sport: existing.sport,
    durationSec: existing.durationSec ?? existing.plannedDurationSec ?? 0,
    movingDurationSec: existing.movingDurationSec,
    distanceM: existing.distanceM,
    avgHr: existing.avgHr,
    avgPaceSecKm: existing.avgPaceSecKm,
    ngpSecKm,
    avgPowerW: existing.avgPowerW,
    normalizedPowerW,
    streams,
    thresholds,
    preferredSource: source,
    manualTss: source === "manual" ? manualTss ?? existing.tss ?? 0 : null,
  });

  if (tssRes.tss == null) {
    return { ok: false, message: "Méthode TSS indisponible pour cette séance." };
  }

  let analytics: WorkoutAnalyticsData | null = null;
  if (existing.analyticsJson) {
    try {
      analytics = JSON.parse(existing.analyticsJson) as WorkoutAnalyticsData;
    } catch {
      analytics = null;
    }
  }
  const nextAnalytics: WorkoutAnalyticsData = analytics
    ? {
        ...analytics,
        tssSource: tssRes.source ?? source,
        tssSourceLocked: true,
        tssCandidates: tssRes.candidates,
      }
    : {
        ...computeWorkoutAnalytics({
          sport: existing.sport,
          durationSec: existing.durationSec ?? existing.plannedDurationSec ?? 0,
          distanceM: existing.distanceM,
          avgHr: existing.avgHr,
          avgPaceSecKm: existing.avgPaceSecKm,
          ngpSecKm,
          avgPowerW: existing.avgPowerW,
          normalizedPowerW,
          avgCadence: existing.avgCadence,
          weightKg: profile.weightKg,
          streams,
          thresholds,
        }),
        tssSource: tssRes.source ?? source,
        tssSourceLocked: true,
        tssCandidates: tssRes.candidates,
      };

  await db
    .update(workouts)
    .set({
      tss: tssRes.tss,
      intensityFactor: tssRes.intensityFactor,
      ngpSecKm: ngpSecKm ?? existing.ngpSecKm,
      normalizedPowerW: normalizedPowerW ?? existing.normalizedPowerW,
      analyticsJson: JSON.stringify(nextAnalytics),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(workouts.id, workoutId))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/analytics");
  revalidatePath(`/workouts/${workoutId}`);
  return { ok: true, message: `TSS mis à jour (${Math.round(tssRes.tss)} · ${source}).` };
}

/** Refreshes laps & GPS streams from Strava for an already imported Strava workout. */
export async function refreshStravaWorkoutAction(
  workoutId: string
): Promise<WorkoutActionResult> {
  try {
    const res = await refreshStravaWorkoutStreams(workoutId);
    if (res.ok) {
      revalidatePath(`/workouts/${workoutId}`);
      revalidatePath("/analytics");
    }
    return { ok: res.ok, message: res.message };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Erreur de synchronisation Strava.",
    };
  }
}
