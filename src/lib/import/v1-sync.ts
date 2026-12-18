import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  athleteProfile,
  dailyMetActivities,
  dailyNutrition,
  dailyWellness,
  nutritionEntries,
  nutritionFavorites,
  thresholdHistory,
  workouts,
  workoutStreams,
  workoutTemplates,
} from "@/db/schema";
import {
  computeSrpe,
  computeTrimp,
  computeWorkoutAnalytics,
  WORKOUT_ANALYTICS_VERSION,
} from "@/lib/physiology/metrics";
import {
  estimateVdotFromLt2Pace,
  estimateVdotFromRace,
  profileToThresholds,
} from "@/lib/physiology/zones";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";

export interface V1SyncOptions {
  /** Import missing workouts & streams (deduplicated against existing Strava/FIT). Default: true */
  includeWorkouts?: boolean;
  /** Update athlete_profile & threshold_history from V1. Default: false (preserves V2 settings) */
  includeProfile?: boolean;
  /** Overwrite non-null V2 values (steps, wellness, nutrition) with V1 values. Default: false */
  overwriteExisting?: boolean;
}

export interface V1SyncSummary {
  stepsDays: number;
  wellnessDays: number;
  nutritionDays: number;
  nutritionEntries: number;
  metActivities: number;
  favorites: number;
  templates: number;
  workoutsImported: number;
  workoutsSkippedDup: number;
  streamsImported: number;
  thresholdsImported: number;
  profileUpdated: boolean;
}

type RawRow = Record<string, unknown>;

interface NormalizedV1Dataset {
  userSettings: RawRow | null;
  nutritionSettings: RawRow | null;
  thresholdHistory: RawRow[];
  dailyWellness: RawRow[];
  dailyNutrition: RawRow[];
  nutritionFavorites: RawRow[];
  workoutTemplates: RawRow[];
  workouts: RawRow[];
  streamsByWorkoutId: Map<number, WorkoutStreamsData>;
}

function pick<T = unknown>(row: RawRow, ...keys: string[]): T | undefined {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null) return row[k] as T;
  }
  return undefined;
}

function asNum(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function asJson<T>(v: unknown): T | null {
  if (v == null) return null;
  if (typeof v === "object") return v as T;
  if (typeof v === "string" && v.trim()) {
    try {
      return JSON.parse(v) as T;
    } catch {
      return null;
    }
  }
  return null;
}

function mapSport(raw: unknown): SportType {
  if (
    raw === "run" ||
    raw === "bike" ||
    raw === "swim" ||
    raw === "strength" ||
    raw === "mobility"
  ) {
    return raw;
  }
  return "other";
}

function mapSource(raw: unknown): "manual" | "fit" | "gpx" | "tcx" | "strava" | "ai_import" {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("fit")) return "fit";
  if (s.includes("gpx")) return "gpx";
  if (s.includes("tcx")) return "tcx";
  if (s.includes("strava")) return "strava";
  return "manual";
}

function mapPosture(profile: unknown): number {
  const s = String(profile ?? "").toLowerCase();
  if (s.includes("très actif") || s.includes("tres actif")) return 1.3;
  if (s.includes("actif") && !s.includes("peu")) return 1.2;
  if (s.includes("peu actif") || s.includes("modér") || s.includes("moder")) return 1.15;
  return 1.1;
}

function mapTefOverride(raw: unknown): "fixed_point" | "real_intake" | null {
  if (raw === "fixed_point") return "fixed_point";
  if (raw === "real_intake" || raw === "actual_grams") return "real_intake";
  return null;
}

function convertV1PointsToStreams(raw: unknown): WorkoutStreamsData | null {
  const pts = asJson<
    Array<{
      t?: number;
      hr?: number | null;
      power?: number | null;
      paceSecPerKm?: number | null;
      speedMps?: number | null;
      elevationM?: number | null;
      cadence?: number | null;
    }>
  >(raw);
  if (!Array.isArray(pts) || pts.length < 2) return null;

  const t: number[] = [];
  const hr: Array<number | null> = [];
  const power: Array<number | null> = [];
  const pace: Array<number | null> = [];
  const speed: Array<number | null> = [];
  const elev: Array<number | null> = [];
  const cadence: Array<number | null> = [];

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    t.push(typeof p.t === "number" ? p.t : i);
    hr.push(typeof p.hr === "number" ? p.hr : null);
    power.push(typeof p.power === "number" ? p.power : null);
    pace.push(typeof p.paceSecPerKm === "number" ? p.paceSecPerKm : null);
    speed.push(typeof p.speedMps === "number" ? p.speedMps : null);
    elev.push(typeof p.elevationM === "number" ? p.elevationM : null);
    cadence.push(typeof p.cadence === "number" ? p.cadence : null);
  }
  return { t, hr, power, pace, speed, elev, cadence };
}

function safeReadTable(src: Database.Database, sql: string): RawRow[] {
  try {
    return src.prepare(sql).all() as RawRow[];
  } catch {
    return [];
  }
}

function readDatasetFromSqlite(dbPath: string): NormalizedV1Dataset {
  const src = new Database(dbPath, { readonly: true });
  try {
    const userSettingsRows = safeReadTable(src, "SELECT * FROM user_settings LIMIT 1");
    const nutritionSettingsRows = safeReadTable(src, "SELECT * FROM nutrition_settings LIMIT 1");
    const thresholdRows = safeReadTable(src, "SELECT * FROM threshold_history");
    const wellnessRows = safeReadTable(src, "SELECT * FROM daily_wellness");
    const nutriRows = safeReadTable(src, "SELECT * FROM daily_nutrition");
    const favRows = safeReadTable(src, "SELECT * FROM nutrition_favorites");
    const tplRows = safeReadTable(src, "SELECT * FROM workout_templates");
    const workoutRows = safeReadTable(src, "SELECT * FROM workouts ORDER BY date ASC");
    const streamRows = safeReadTable(src, "SELECT workout_id, points_json FROM workout_streams");

    const streamsByWorkoutId = new Map<number, WorkoutStreamsData>();
    for (const s of streamRows) {
      const wid = asNum(s.workout_id);
      if (wid == null) continue;
      const converted = convertV1PointsToStreams(s.points_json);
      if (converted) streamsByWorkoutId.set(wid, converted);
    }

    return {
      userSettings: userSettingsRows[0] ?? null,
      nutritionSettings: nutritionSettingsRows[0] ?? null,
      thresholdHistory: thresholdRows,
      dailyWellness: wellnessRows,
      dailyNutrition: nutriRows,
      nutritionFavorites: favRows,
      workoutTemplates: tplRows,
      workouts: workoutRows,
      streamsByWorkoutId,
    };
  } finally {
    src.close();
  }
}

function readDatasetFromJson(snapshot: unknown): NormalizedV1Dataset {
  if (!snapshot || typeof snapshot !== "object") {
    throw new Error("Fichier JSON PlanSport V1 invalide.");
  }
  const obj = snapshot as Record<string, unknown>;
  const root =
    obj.data && typeof obj.data === "object" ? (obj.data as Record<string, unknown>) : obj;

  const arr = (key: string): RawRow[] =>
    Array.isArray(root[key]) ? (root[key] as RawRow[]) : [];

  const usList = arr("userSettings");
  const nsList = arr("nutritionSettings");

  return {
    userSettings: usList[0] ?? null,
    nutritionSettings: nsList[0] ?? null,
    thresholdHistory: arr("thresholdHistory"),
    dailyWellness: arr("dailyWellness"),
    dailyNutrition: arr("dailyNutrition"),
    nutritionFavorites: arr("nutritionFavorites"),
    workoutTemplates: arr("workoutTemplates"),
    workouts: arr("workouts"),
    streamsByWorkoutId: new Map(),
  };
}

function mergeVal<T>(existing: T | null | undefined, incoming: T | null | undefined, overwrite: boolean): T | null {
  if (incoming == null) return existing ?? null;
  if (overwrite || existing == null) return incoming;
  return existing;
}

async function applyV1Dataset(
  dataset: NormalizedV1Dataset,
  options: V1SyncOptions = {}
): Promise<V1SyncSummary> {
  const includeWorkouts = options.includeWorkouts ?? true;
  const includeProfile = options.includeProfile ?? true;
  const overwrite = options.overwriteExisting ?? false;

  const dst = getDb();
  const summary: V1SyncSummary = {
    stepsDays: 0,
    wellnessDays: 0,
    nutritionDays: 0,
    nutritionEntries: 0,
    metActivities: 0,
    favorites: 0,
    templates: 0,
    workoutsImported: 0,
    workoutsSkippedDup: 0,
    streamsImported: 0,
    thresholdsImported: 0,
    profileUpdated: false,
  };

  // Ensure singleton athlete_profile exists
  let currentProfile = await dst
    .select()
    .from(athleteProfile)
    .where(eq(athleteProfile.id, 1))
    .get();
  if (!currentProfile) {
    await dst.insert(athleteProfile).values({ id: 1 }).onConflictDoNothing().run();
    currentProfile = (await dst
      .select()
      .from(athleteProfile)
      .where(eq(athleteProfile.id, 1))
      .get())!;
  }

  // 1. Optional profile & threshold history
  if (includeProfile && (dataset.userSettings || dataset.nutritionSettings)) {
    const us = dataset.userSettings ?? {};
    const ns = dataset.nutritionSettings ?? {};
    const zones = asJson<Record<string, number>>(pick(us, "zonesJson", "zones_json")) ?? {};
    const autoDeductRaw = pick(ns, "autoDeductSportSteps", "auto_deduct_sport_steps");

    const runLt2PaceSec =
      asNum(zones.lt2RunPaceSecPerKm) ??
      asNum(pick(us, "thresholdPaceSecPerKm", "threshold_pace_sec_per_km")) ??
      currentProfile.runLt2PaceSec;
    const recentDist = asNum(pick(us, "recentRaceDistanceM", "recent_race_distance_m"));
    const recentTime = asNum(pick(us, "recentRaceTimeSec", "recent_race_time_sec"));
    const computedVdot =
      recentDist && recentTime && recentDist >= 1000 && recentTime >= 180
        ? estimateVdotFromRace(recentDist, recentTime)
        : estimateVdotFromLt2Pace(runLt2PaceSec);

    const profilePatch = {
      birthDate: String(pick(ns, "birthDate", "birth_date") ?? currentProfile.birthDate),
      sex: (String(pick(ns, "sex") ?? currentProfile.sex).toLowerCase().startsWith("f")
        ? "F"
        : "M") as "M" | "F",
      heightCm: asNum(pick(ns, "heightCm", "height_cm")) ?? currentProfile.heightCm,
      weightKg: asNum(pick(us, "weightKg", "weight_kg")) ?? currentProfile.weightKg,
      runLt1Hr: asNum(zones.lt1RunBpm) ?? currentProfile.runLt1Hr,
      runLt2Hr:
        asNum(zones.lt2RunBpm) ??
        asNum(pick(us, "lthrBpm", "lthr_bpm")) ??
        currentProfile.runLt2Hr,
      runLt1PaceSec: asNum(zones.lt1RunPaceSecPerKm) ?? currentProfile.runLt1PaceSec,
      runLt2PaceSec,
      vdot: computedVdot,
      bikeLt1Hr: asNum(zones.lt1BikeBpm) ?? currentProfile.bikeLt1Hr,
      bikeLt2Hr: asNum(zones.lt2BikeBpm) ?? currentProfile.bikeLt2Hr,
      bikeLt1Watts: asNum(zones.lt1BikeWatts) ?? currentProfile.bikeLt1Watts,
      bikeLt2Watts:
        asNum(zones.lt2BikeWatts) ??
        asNum(pick(us, "ftpWatts", "ftp_watts")) ??
        currentProfile.bikeLt2Watts,
      swimCssSec100m:
        asNum(pick(us, "swimCssSecPer100m", "swim_css_sec_per_100m")) ??
        currentProfile.swimCssSec100m,
      restingHr:
        asNum(pick(us, "restingHrBpm", "resting_hr_bpm")) ?? currentProfile.restingHr,
      maxHr: asNum(pick(us, "maxHrBpm", "max_hr_bpm")) ?? currentProfile.maxHr,
      postureFactor: mapPosture(pick(ns, "posturalProfile", "postural_profile")),
      autoDeductSportSteps:
        autoDeductRaw === undefined ? currentProfile.autoDeductSportSteps : autoDeductRaw !== 0 && autoDeductRaw !== false,
      updatedAt: new Date().toISOString(),
    };

    await dst
      .update(athleteProfile)
      .set(profilePatch)
      .where(eq(athleteProfile.id, 1))
      .run();
    currentProfile = (await dst
      .select()
      .from(athleteProfile)
      .where(eq(athleteProfile.id, 1))
      .get())!;
    summary.profileUpdated = true;
  }

  const thresholds = profileToThresholds(currentProfile);

  if (includeProfile) {
    for (const h of dataset.thresholdHistory) {
      const eff = String(pick(h, "recordedAt", "recorded_at") ?? "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eff)) continue;
      const res = await dst
        .insert(thresholdHistory)
        .values({
          effectiveDate: eff,
          runLt1Hr: thresholds.runLt1Hr,
          runLt2Hr: asNum(pick(h, "lthrBpm", "lthr_bpm")) ?? thresholds.runLt2Hr,
          runLt1PaceSec: thresholds.runLt1PaceSec,
          runLt2PaceSec:
            asNum(pick(h, "thresholdPaceSecPerKm", "threshold_pace_sec_per_km")) ??
            thresholds.runLt2PaceSec,
          bikeLt1Hr: thresholds.bikeLt1Hr,
          bikeLt2Hr: thresholds.bikeLt2Hr,
          bikeLt1Watts: thresholds.bikeLt1Watts,
          bikeLt2Watts: asNum(pick(h, "ftpWatts", "ftp_watts")) ?? thresholds.bikeLt2Watts,
          swimCssSec100m:
            asNum(pick(h, "swimCssSecPer100m", "swim_css_sec_per_100m")) ??
            thresholds.swimCssSec100m,
          restingHr: asNum(pick(h, "restingHrBpm", "resting_hr_bpm")) ?? thresholds.restingHr,
          maxHr: asNum(pick(h, "maxHrBpm", "max_hr_bpm")) ?? thresholds.maxHr,
          note: (pick<string>(h, "notes") ?? "Import PlanSport V1") || null,
        })
        .onConflictDoNothing()
        .run();
      if (res.changes > 0) summary.thresholdsImported++;
    }
  }

  // 2. Sync daily_wellness (sleep, HRV, resting HR, energy, soreness, weight, notes)
  for (const dw of dataset.dailyWellness) {
    const date = String(dw.date ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    const existing = await dst
      .select()
      .from(dailyWellness)
      .where(eq(dailyWellness.date, date))
      .get();

    const sleepH = asNum(pick(dw, "sleepHours", "sleep_hours"));
    const incoming = {
      sleepDurationMin: sleepH != null ? Math.round(sleepH * 60) : null,
      sleepQuality: asNum(pick(dw, "sleepQuality", "sleep_quality")) != null
        ? Math.round(asNum(pick(dw, "sleepQuality", "sleep_quality"))!)
        : null,
      restingHr: asNum(pick(dw, "restingHr", "resting_hr")) != null
        ? Math.round(asNum(pick(dw, "restingHr", "resting_hr"))!)
        : null,
      hrvMs: asNum(pick(dw, "hrvMs", "hrv_ms")),
      energy: asNum(pick(dw, "energyScore", "energy_score")) != null
        ? Math.round(asNum(pick(dw, "energyScore", "energy_score"))!)
        : null,
      soreness: asNum(pick(dw, "sorenessScore", "soreness_score")) != null
        ? Math.round(asNum(pick(dw, "sorenessScore", "soreness_score"))!)
        : null,
      weightKg: asNum(pick(dw, "weightKg", "weight_kg")),
      notes: (pick<string>(dw, "notes") ?? null) || null,
    };

    const merged = {
      date,
      sleepDurationMin: mergeVal(existing?.sleepDurationMin, incoming.sleepDurationMin, overwrite),
      sleepQuality: mergeVal(existing?.sleepQuality, incoming.sleepQuality, overwrite),
      restingHr: mergeVal(existing?.restingHr, incoming.restingHr, overwrite),
      hrvMs: mergeVal(existing?.hrvMs, incoming.hrvMs, overwrite),
      energy: mergeVal(existing?.energy, incoming.energy, overwrite),
      soreness: mergeVal(existing?.soreness, incoming.soreness, overwrite),
      weightKg: mergeVal(existing?.weightKg, incoming.weightKg, overwrite),
      rawSteps: existing?.rawSteps ?? null,
      notes: mergeVal(existing?.notes, incoming.notes, overwrite),
      updatedAt: String(pick(dw, "updatedAt", "updated_at") ?? new Date().toISOString()),
    };

    await dst
      .insert(dailyWellness)
      .values(merged)
      .onConflictDoUpdate({
        target: dailyWellness.date,
        set: {
          sleepDurationMin: merged.sleepDurationMin,
          sleepQuality: merged.sleepQuality,
          restingHr: merged.restingHr,
          hrvMs: merged.hrvMs,
          energy: merged.energy,
          soreness: merged.soreness,
          weightKg: merged.weightKg,
          notes: merged.notes,
        },
      })
      .run();
    summary.wellnessDays++;
  }

  // 3. Sync daily_nutrition -> rawSteps, daily_nutrition overrides, nutrition_entries, daily_met_activities
  const customWattsByWorkoutId = new Map<number, number>();

  for (const nr of dataset.dailyNutrition) {
    const date = String(nr.date ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

    // Collect workout customWatts overrides
    const overrides = asJson<Record<string, { customWatts?: number }>>(
      pick(nr, "workoutOverridesJson", "workout_overrides_json")
    );
    if (overrides) {
      for (const [wid, cfg] of Object.entries(overrides)) {
        if (typeof cfg?.customWatts === "number" && cfg.customWatts > 0) {
          customWattsByWorkoutId.set(Number(wid), cfg.customWatts);
        }
      }
    }

    // Steps -> daily_wellness.rawSteps
    const steps = asNum(nr.steps);
    if (steps != null && steps > 0) {
      const existingW = await dst
        .select()
        .from(dailyWellness)
        .where(eq(dailyWellness.date, date))
        .get();
      const nextSteps = mergeVal(existingW?.rawSteps, Math.round(steps), overwrite);
      await dst
        .insert(dailyWellness)
        .values({ date, rawSteps: nextSteps })
        .onConflictDoUpdate({
          target: dailyWellness.date,
          set: { rawSteps: nextSteps },
        })
        .run();
      if (overwrite || existingW?.rawSteps == null) {
        summary.stepsDays++;
      }
    }

    // Daily nutrition row (parent of nutrition_entries & daily_met_activities)
    const deductRaw = pick(nr, "deductSportSteps", "deduct_sport_steps");
    const autoDeduct =
      deductRaw === undefined
        ? null
        : deductRaw === true || deductRaw === 1
          ? true
          : deductRaw === false || deductRaw === 0
            ? false
            : null;
    const offsetRaw = asNum(pick(nr, "targetDeltaKcalOverride", "target_delta_kcal_override"));
    const tefOverride = mapTefOverride(pick(nr, "tefModeOverride", "tef_mode_override"));
    const notesVal = (pick<string>(nr, "notes") ?? null) || null;

    const existingN = await dst
      .select()
      .from(dailyNutrition)
      .where(eq(dailyNutrition.date, date))
      .get();

    const mergedN = {
      date,
      tefModeOverride: mergeVal(existingN?.tefModeOverride, tefOverride, overwrite),
      kcalOffsetOverride: mergeVal(
        existingN?.kcalOffsetOverride,
        offsetRaw != null ? Math.round(offsetRaw) : null,
        overwrite
      ),
      autoDeductStepsOverride: mergeVal(existingN?.autoDeductStepsOverride, autoDeduct, overwrite),
      notes: mergeVal(existingN?.notes, notesVal, overwrite),
      updatedAt: String(pick(nr, "updatedAt", "updated_at") ?? new Date().toISOString()),
    };

    await dst
      .insert(dailyNutrition)
      .values(mergedN)
      .onConflictDoUpdate({
        target: dailyNutrition.date,
        set: {
          tefModeOverride: mergedN.tefModeOverride,
          kcalOffsetOverride: mergedN.kcalOffsetOverride,
          autoDeductStepsOverride: mergedN.autoDeductStepsOverride,
          notes: mergedN.notes,
        },
      })
      .run();
    summary.nutritionDays++;

    // Intake entries
    const intakeList = asJson<Array<RawRow>>(
      pick(nr, "intakeEntriesJson", "intake_entries_json")
    );
    let hasEntriesForDate = false;
    if (Array.isArray(intakeList) && intakeList.length > 0) {
      for (let i = 0; i < intakeList.length; i++) {
        const item = intakeList[i];
        const directKcal = asNum(item.directKcal) ?? 0;
        const p = asNum(item.proteinG) ?? 0;
        const cm = asNum(item.carbsMealG) ?? 0;
        const ce = asNum(item.carbsEffortG) ?? 0;
        const f = asNum(item.fatG) ?? 0;
        if (directKcal <= 0 && p <= 0 && cm <= 0 && ce <= 0 && f <= 0) continue;

        const entryType: "direct_kcal" | "effort_carbs" | "macros" =
          directKcal > 0
            ? "direct_kcal"
            : ce > 0 && p === 0 && cm === 0 && f === 0
              ? "effort_carbs"
              : "macros";

        const rowVal = {
          id: `v1-${date}-${i}`,
          date,
          loggedAt: String(item.createdAt || `${date}T12:00:00Z`),
          label: String(item.label || "Repas"),
          entryType,
          source: "manual" as const,
          proteinG: p,
          carbsMealG: cm,
          carbsEffortG: ce,
          fatG: f,
          directKcal,
          compositionNote: null,
        };

        const ins = overwrite
          ? await dst
              .insert(nutritionEntries)
              .values(rowVal)
              .onConflictDoUpdate({ target: nutritionEntries.id, set: rowVal })
              .run()
          : await dst.insert(nutritionEntries).values(rowVal).onConflictDoNothing().run();

        if (ins.changes > 0) summary.nutritionEntries++;
        hasEntriesForDate = true;
      }
    }

    if (!hasEntriesForDate) {
      const directKcal = asNum(pick(nr, "directKcal", "direct_kcal")) ?? 0;
      const p = asNum(pick(nr, "proteinG", "protein_g")) ?? 0;
      const cm = asNum(pick(nr, "carbsMealG", "carbs_meal_g")) ?? 0;
      const ce = asNum(pick(nr, "carbsEffortG", "carbs_effort_g")) ?? 0;
      const f = asNum(pick(nr, "fatG", "fat_g")) ?? 0;
      if (directKcal > 0 || p > 0 || cm > 0 || ce > 0 || f > 0) {
        const entryType: "direct_kcal" | "effort_carbs" | "macros" =
          directKcal > 0
            ? "direct_kcal"
            : ce > 0 && p === 0 && cm === 0 && f === 0
              ? "effort_carbs"
              : "macros";

        const rowVal = {
          id: `v1-${date}-total`,
          date,
          loggedAt: `${date}T20:00:00Z`,
          label: "Total journalier (PlanSport V1)",
          entryType,
          source: "manual" as const,
          proteinG: p,
          carbsMealG: cm,
          carbsEffortG: ce,
          fatG: f,
          directKcal,
          compositionNote: null,
        };

        const ins = overwrite
          ? await dst
              .insert(nutritionEntries)
              .values(rowVal)
              .onConflictDoUpdate({ target: nutritionEntries.id, set: rowVal })
              .run()
          : await dst.insert(nutritionEntries).values(rowVal).onConflictDoNothing().run();
        if (ins.changes > 0) summary.nutritionEntries++;
      }
    }

    // Extra MET activities
    const extraMet = asJson<Array<RawRow>>(
      pick(nr, "extraActivitiesJson", "extra_activities_json")
    );
    if (Array.isArray(extraMet) && extraMet.length > 0) {
      for (let i = 0; i < extraMet.length; i++) {
        const m = extraMet[i];
        const met = asNum(m.met);
        const durationMin = asNum(pick(m, "durationMin", "duration_min"));
        if (!met || !durationMin || durationMin <= 0) continue;

        const rowVal = {
          id: `v1-met-${date}-${i}`,
          date,
          compendiumCode: (pick<string>(m, "compendiumCode", "code") ?? null) || null,
          label: String(m.label || m.name || "Activité MET"),
          category: String(m.category || "Autre"),
          met,
          durationMin: Math.round(durationMin),
          isAmbulatory: Boolean(pick(m, "isAmbulatory", "is_ambulatory")),
        };

        const ins = overwrite
          ? await dst
              .insert(dailyMetActivities)
              .values(rowVal)
              .onConflictDoUpdate({ target: dailyMetActivities.id, set: rowVal })
              .run()
          : await dst.insert(dailyMetActivities).values(rowVal).onConflictDoNothing().run();
        if (ins.changes > 0) summary.metActivities++;
      }
    }
  }

  // 4. Sync nutrition_favorites
  for (let i = 0; i < dataset.nutritionFavorites.length; i++) {
    const fav = dataset.nutritionFavorites[i];
    const label = String(pick(fav, "label", "name") ?? "").trim();
    if (!label) continue;
    const directKcal = asNum(pick(fav, "directKcal", "direct_kcal")) ?? 0;
    const p = asNum(pick(fav, "proteinG", "protein_g")) ?? 0;
    const cm = asNum(pick(fav, "carbsMealG", "carbs_meal_g")) ?? 0;
    const ce = asNum(pick(fav, "carbsEffortG", "carbs_effort_g")) ?? 0;
    const f = asNum(pick(fav, "fatG", "fat_g")) ?? 0;
    const entryType: "direct_kcal" | "effort_carbs" | "macros" =
      directKcal > 0
        ? "direct_kcal"
        : ce > 0 && p === 0 && cm === 0 && f === 0
          ? "effort_carbs"
          : "macros";
    const fid = `v1-fav-${pick(fav, "id") ?? i}`;

    const ins = await dst
      .insert(nutritionFavorites)
      .values({
        id: fid,
        name: label,
        entryType,
        proteinG: p,
        carbsMealG: cm,
        carbsEffortG: ce,
        fatG: f,
        directKcal,
        usageCount: 0,
      })
      .onConflictDoNothing()
      .run();
    if (ins.changes > 0) summary.favorites++;
  }

  // 5. Sync workout_templates
  for (let i = 0; i < dataset.workoutTemplates.length; i++) {
    const tpl = dataset.workoutTemplates[i];
    const name = String(pick(tpl, "title", "name") ?? "").trim();
    if (!name) continue;
    const tid = `v1-tpl-${pick(tpl, "id") ?? i}`;
    const struct = asJson(pick(tpl, "structureJson", "structure_json"));
    const strength = asJson(pick(tpl, "strengthJson", "strength_json"));

    const ins = await dst
      .insert(workoutTemplates)
      .values({
        id: tid,
        name,
        sport: mapSport(tpl.sport),
        description: (pick<string>(tpl, "description") ?? null) || null,
        estimatedDurationSec:
          asNum(pick(tpl, "plannedDurationSec", "planned_duration_sec")) != null
            ? Math.round(asNum(pick(tpl, "plannedDurationSec", "planned_duration_sec"))!)
            : null,
        estimatedDistanceM: asNum(pick(tpl, "plannedDistanceM", "planned_distance_m")),
        estimatedTss: asNum(pick(tpl, "plannedTss", "planned_tss")),
        structureJson: struct ? JSON.stringify(struct) : null,
        strengthSetsJson: strength ? JSON.stringify(strength) : null,
      })
      .onConflictDoNothing()
      .run();
    if (ins.changes > 0) summary.templates++;
  }

  // 6. Optional workouts + workout_streams (with smart dedup against existing Strava/FIT)
  if (includeWorkouts && dataset.workouts.length > 0) {
    const existingAll = await dst.select().from(workouts).all();
    const existingIds = new Set(existingAll.map((w) => w.id));
    const existingHashes = new Set(
      existingAll.map((w) => w.fileHash).filter((h): h is string => Boolean(h))
    );

    for (const w of dataset.workouts) {
      const numId = asNum(w.id);
      if (numId == null) continue;
      const id = `v1-${numId}`;
      const date = String(w.date ?? "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;

      const sport = mapSport(w.sport);
      const status = (
        w.status === "completed" || w.status === "skipped" ? w.status : "planned"
      ) as "planned" | "completed" | "skipped";
      const fileHashRaw = pick<string>(w, "fileHash", "file_hash");
      const fileHash = fileHashRaw && fileHashRaw.trim() ? fileHashRaw.trim() : null;
      const durSec =
        asNum(pick(w, "actualDurationSec", "actual_duration_sec")) != null
          ? Math.round(asNum(pick(w, "actualDurationSec", "actual_duration_sec"))!)
          : null;
      const customWatts = customWattsByWorkoutId.get(numId) ?? null;

      // Exact dedup
      if (existingIds.has(id) || (fileHash && existingHashes.has(fileHash))) {
        summary.workoutsSkippedDup++;
        continue;
      }

      // Fuzzy dedup for completed workouts (e.g. already synced from Strava or Coros FIT)
      if (status === "completed") {
        const fuzzyMatch = existingAll.find((ew) => {
          if (ew.date !== date || ew.sport !== sport || ew.status !== "completed") {
            return false;
          }
          if (durSec && ew.durationSec) {
            const diff = Math.abs(ew.durationSec - durSec);
            return diff <= Math.max(300, durSec * 0.15);
          }
          return true;
        });

        if (fuzzyMatch) {
          // Backfill custom watts on bike workout if missing in V2
          if (sport === "bike" && customWatts && !fuzzyMatch.avgPowerW) {
            const workKj = fuzzyMatch.durationSec
              ? Math.round(((customWatts * fuzzyMatch.durationSec) / 1000) * 10) / 10
              : null;
            await dst
              .update(workouts)
              .set({ avgPowerW: customWatts, workKj })
              .where(eq(workouts.id, fuzzyMatch.id))
              .run();
          }
          summary.workoutsSkippedDup++;
          continue;
        }
      }

      const rawPower = asNum(pick(w, "avgPower", "avg_power"));
      const avgPowerW = rawPower && rawPower > 0 ? rawPower : customWatts;
      const rawNp = asNum(pick(w, "normalizedPower", "normalized_power"));
      const normalizedPowerW = rawNp && rawNp > 0 ? rawNp : null;
      const workKj =
        sport === "bike" && avgPowerW && durSec
          ? Math.round(((avgPowerW * durSec) / 1000) * 10) / 10
          : null;
      const rawHr = asNum(pick(w, "avgHr", "avg_hr"));
      const avgHr = rawHr && rawHr > 0 ? rawHr : null;
      const rawRpe = asNum(w.rpe);
      const rpe = rawRpe && rawRpe >= 1 ? Math.round(rawRpe) : null;
      const trimp =
        durSec && avgHr
          ? computeTrimp(durSec, avgHr, thresholds.restingHr, thresholds.maxHr, currentProfile.sex)
          : null;
      const srpe = durSec && rpe ? computeSrpe(durSec, rpe) : null;
      const stream = dataset.streamsByWorkoutId.get(numId) ?? null;

      const plannedDur = asNum(pick(w, "plannedDurationSec", "planned_duration_sec"));
      const analytics = computeWorkoutAnalytics({
        sport,
        durationSec: durSec ?? (plannedDur ?? 0),
        avgHr,
        streams: stream,
        thresholds,
      });

      const notesParts = [
        pick<string>(w, "description"),
        pick<string>(w, "feelingNotes", "feeling_notes"),
      ].filter((x): x is string => typeof x === "string" && x.trim().length > 0);

      const row = {
        id,
        date,
        startedAt: null,
        sport,
        status,
        title: String(w.title || "Séance"),
        notes: notesParts.length > 0 ? notesParts.join("\n") : null,
        plannedDurationSec: plannedDur != null ? Math.round(plannedDur) : null,
        plannedDistanceM: asNum(pick(w, "plannedDistanceM", "planned_distance_m")),
        plannedElevationM: null,
        plannedTss: asNum(pick(w, "plannedTss", "planned_tss")),
        structureJson: null,
        durationSec: durSec,
        movingDurationSec: durSec,
        distanceM: asNum(pick(w, "actualDistanceM", "actual_distance_m")),
        elevationGainM: asNum(pick(w, "elevationGainM", "elevation_gain_m")),
        avgHr,
        maxHr: asNum(pick(w, "maxHr", "max_hr")),
        avgPowerW,
        normalizedPowerW,
        workKj,
        avgPaceSecKm: asNum(pick(w, "avgPaceSecPerKm", "avg_pace_sec_per_km")),
        ngpSecKm: null,
        avgCadence: null,
        tss: asNum(w.tss),
        intensityFactor: asNum(pick(w, "intensityFactor", "intensity_factor")),
        trimp,
        rpe,
        srpe,
        caloriesKcal: null,
        strengthSetsJson: null,
        analyticsVersion: WORKOUT_ANALYTICS_VERSION,
        analyticsJson: JSON.stringify(analytics),
        source: mapSource(w.source),
        externalId: null,
        fileHash,
        createdAt: String(pick(w, "createdAt", "created_at") ?? new Date().toISOString()),
        updatedAt: new Date().toISOString(),
      };

      const ins = await dst.insert(workouts).values(row).onConflictDoNothing().run();
      if (ins.changes > 0) {
        summary.workoutsImported++;
        existingIds.add(id);
        if (fileHash) existingHashes.add(fileHash);
      }

      if (stream) {
        await dst
          .insert(workoutStreams)
          .values({
            workoutId: id,
            sampleCount: stream.t.length,
            streamsJson: JSON.stringify(stream),
          })
          .onConflictDoUpdate({
            target: workoutStreams.workoutId,
            set: {
              sampleCount: stream.t.length,
              streamsJson: JSON.stringify(stream),
            },
          })
          .run();
        summary.streamsImported++;
      }
    }
  }

  return summary;
}

export async function syncFromV1JsonSnapshot(
  snapshot: unknown,
  options?: V1SyncOptions
): Promise<V1SyncSummary> {
  const dataset = readDatasetFromJson(snapshot);
  return applyV1Dataset(dataset, options);
}

export async function syncFromV1SqliteFile(
  dbPath: string,
  options?: V1SyncOptions
): Promise<V1SyncSummary> {
  const dataset = readDatasetFromSqlite(dbPath);
  return applyV1Dataset(dataset, options);
}

export async function syncFromV1SqliteBuffer(
  buffer: Buffer,
  options?: V1SyncOptions
): Promise<V1SyncSummary> {
  // Verify SQLite magic header ("SQLite format 3\0")
  if (buffer.length < 16 || buffer.subarray(0, 15).toString("ascii") !== "SQLite format 3") {
    throw new Error("Fichier SQLite (.db) invalide.");
  }
  const tmpPath = path.join(os.tmpdir(), `datasport-v1-${crypto.randomUUID()}.db`);
  try {
    fs.writeFileSync(tmpPath, buffer);
    return await syncFromV1SqliteFile(tmpPath, options);
  } finally {
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
  }
}

export function formatV1SyncSummary(s: V1SyncSummary): string {
  const parts: string[] = [];
  if (s.stepsDays > 0) parts.push(`${s.stepsDays} j de pas`);
  if (s.wellnessDays > 0) parts.push(`${s.wellnessDays} check-in(s)`);
  if (s.nutritionEntries > 0) parts.push(`${s.nutritionEntries} apport(s)`);
  if (s.metActivities > 0) parts.push(`${s.metActivities} activité(s) MET`);
  if (s.favorites > 0) parts.push(`${s.favorites} favori(s)`);
  if (s.workoutsImported > 0) parts.push(`${s.workoutsImported} séance(s)`);
  if (s.workoutsSkippedDup > 0) parts.push(`${s.workoutsSkippedDup} doublon(s) ignoré(s)`);
  if (s.profileUpdated) parts.push("profil mis à jour");
  if (parts.length === 0) {
    return "Synchronisation terminée : toutes les données étaient déjà à jour.";
  }
  return `Synchronisé : ${parts.join(", ")}.`;
}
