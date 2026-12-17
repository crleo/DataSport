import Database from "better-sqlite3";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb, getSqlite } from "../src/db";
import {
  athleteProfile,
  dailyNutrition,
  dailyWellness,
  nutritionEntries,
  thresholdHistory,
  workouts,
  workoutStreams,
} from "../src/db/schema";
import {
  computeSrpe,
  computeTrimp,
  computeWorkoutAnalytics,
  WORKOUT_ANALYTICS_VERSION,
} from "../src/lib/physiology/metrics";
import { profileToThresholds } from "../src/lib/physiology/zones";
import type { WorkoutStreamsData } from "../src/lib/schemas/workout";
import type { SportType } from "../src/lib/schemas/settings";

const sourceArg =
  process.argv[2] ??
  "C:/Users/crleo/Python/app_planning/veloxlog/data/training.db";

const srcPath = path.resolve(sourceArg);
console.log(`[DataSport] Lecture PlanSport V1 : ${srcPath}`);

const src = new Database(srcPath, { readonly: true });
const dst = getDb();

function mapSport(raw: string | null): SportType {
  if (raw === "run" || raw === "bike" || raw === "swim" || raw === "strength" || raw === "mobility") {
    return raw;
  }
  return "other";
}

function mapSource(raw: string | null): "manual" | "fit" | "gpx" | "tcx" | "strava" | "ai_import" {
  const s = (raw ?? "").toLowerCase();
  if (s.includes("fit")) return "fit";
  if (s.includes("gpx")) return "gpx";
  if (s.includes("tcx")) return "tcx";
  if (s.includes("strava")) return "strava";
  return "manual";
}

function mapPosture(profile: string | null): number {
  const s = (profile ?? "").toLowerCase();
  if (s.includes("très actif") || s.includes("tres actif")) return 1.3;
  if (s.includes("actif")) return 1.2;
  if (s.includes("modér") || s.includes("moder")) return 1.15;
  return 1.1; // sédentaire
}

function convertV1PointsToStreams(pointsJson: string): WorkoutStreamsData | null {
  try {
    const pts = JSON.parse(pointsJson) as Array<{
      t?: number;
      hr?: number | null;
      power?: number | null;
      paceSecPerKm?: number | null;
      speedMps?: number | null;
      elevationM?: number | null;
      cadence?: number | null;
    }>;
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
  } catch {
    return null;
  }
}

async function run() {
  // 1. Migrate Profile (user_settings + nutrition_settings)
  const us = src.prepare("SELECT * FROM user_settings LIMIT 1").get() as Record<string, unknown> | undefined;
  const ns = src.prepare("SELECT * FROM nutrition_settings LIMIT 1").get() as Record<string, unknown> | undefined;

  let zones: Record<string, number> = {};
  if (us?.zones_json && typeof us.zones_json === "string") {
    try {
      zones = JSON.parse(us.zones_json);
    } catch {
      zones = {};
    }
  }

  const profilePatch = {
    birthDate: (ns?.birth_date as string) || "1992-01-01",
    sex: (String(ns?.sex ?? "M").toLowerCase().startsWith("f") ? "F" : "M") as "M" | "F",
    heightCm: Number(ns?.height_cm) || 178,
    weightKg: Number(us?.weight_kg) || 70,
    runLt1Hr: Number(zones.lt1RunBpm) || 147,
    runLt2Hr: Number(zones.lt2RunBpm ?? us?.lthr_bpm) || 165,
    runLt1PaceSec: Number(zones.lt1RunPaceSecPerKm) || 266,
    runLt2PaceSec: Number(zones.lt2RunPaceSecPerKm ?? us?.threshold_pace_sec_per_km) || 235,
    bikeLt1Hr: Number(zones.lt1BikeBpm) || 141,
    bikeLt2Hr: Number(zones.lt2BikeBpm) || 159,
    bikeLt1Watts: Number(zones.lt1BikeWatts) || 191,
    bikeLt2Watts: Number(zones.lt2BikeWatts ?? us?.ftp_watts) || 255,
    swimCssSec100m: Number(us?.swim_css_sec_per_100m) || 105,
    restingHr: Number(us?.resting_hr_bpm) || 48,
    maxHr: Number(us?.max_hr_bpm) || 180,
    postureFactor: mapPosture(ns?.postural_profile as string | null),
    autoDeductSportSteps: ns?.auto_deduct_sport_steps !== 0,
    updatedAt: new Date().toISOString(),
  };

  await dst.insert(athleteProfile).values({ id: 1, ...profilePatch }).onConflictDoUpdate({
    target: athleteProfile.id,
    set: profilePatch,
  }).run();

  const currentProfile = (await dst.select().from(athleteProfile).where(eq(athleteProfile.id, 1)).get())!;
  const thresholds = profileToThresholds(currentProfile);

  // 2. Migrate threshold_history
  const v1History = src.prepare("SELECT * FROM threshold_history").all() as Array<Record<string, unknown>>;
  for (const h of v1History) {
    const eff = String(h.recorded_at ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eff)) continue;
    await dst
      .insert(thresholdHistory)
      .values({
        effectiveDate: eff,
        runLt1Hr: thresholds.runLt1Hr,
        runLt2Hr: Number(h.lthr_bpm) || thresholds.runLt2Hr,
        runLt1PaceSec: thresholds.runLt1PaceSec,
        runLt2PaceSec: Number(h.threshold_pace_sec_per_km) || thresholds.runLt2PaceSec,
        bikeLt1Hr: thresholds.bikeLt1Hr,
        bikeLt2Hr: thresholds.bikeLt2Hr,
        bikeLt1Watts: thresholds.bikeLt1Watts,
        bikeLt2Watts: Number(h.ftp_watts) || thresholds.bikeLt2Watts,
        swimCssSec100m: Number(h.swim_css_sec_per_100m) || thresholds.swimCssSec100m,
        restingHr: Number(h.resting_hr_bpm) || thresholds.restingHr,
        maxHr: Number(h.max_hr_bpm) || thresholds.maxHr,
        note: (h.notes as string) ?? "Import PlanSport V1",
      })
      .onConflictDoNothing()
      .run();
  }

  // Collect customWatts overrides from V1 daily_nutrition.workout_overrides_json
  const v1NutriRows = src.prepare("SELECT * FROM daily_nutrition").all() as Array<Record<string, unknown>>;
  const customWattsByWorkoutId = new Map<number, number>();
  for (const nr of v1NutriRows) {
    if (typeof nr.workout_overrides_json === "string") {
      try {
        const overrides = JSON.parse(nr.workout_overrides_json) as Record<string, { customWatts?: number }>;
        for (const [wid, cfg] of Object.entries(overrides)) {
          if (typeof cfg?.customWatts === "number" && cfg.customWatts > 0) {
            customWattsByWorkoutId.set(Number(wid), cfg.customWatts);
          }
        }
      } catch {
        // ignore
      }
    }
  }

  // Index V1 streams by workout_id
  const v1Streams = src.prepare("SELECT workout_id, points_json FROM workout_streams").all() as Array<{
    workout_id: number;
    points_json: string;
  }>;
  const streamsMap = new Map<number, WorkoutStreamsData>();
  for (const s of v1Streams) {
    const converted = convertV1PointsToStreams(s.points_json);
    if (converted) streamsMap.set(s.workout_id, converted);
  }

  // 3. Migrate workouts + workout_streams + pre-computed analyticsJson
  const v1Workouts = src.prepare("SELECT * FROM workouts ORDER BY date ASC").all() as Array<Record<string, unknown>>;
  let importedWorkouts = 0;
  let importedStreams = 0;

  for (const w of v1Workouts) {
    const numId = Number(w.id);
    const id = `v1-${numId}`;
    const sport = mapSport(w.sport as string | null);
    const status = (w.status === "completed" || w.status === "skipped" ? w.status : "planned") as
      | "planned"
      | "completed"
      | "skipped";
    const durSec = typeof w.actual_duration_sec === "number" ? Math.round(w.actual_duration_sec) : null;
    const avgPowerW =
      typeof w.avg_power === "number" && w.avg_power > 0
        ? w.avg_power
        : (customWattsByWorkoutId.get(numId) ?? null);
    const normalizedPowerW =
      typeof w.normalized_power === "number" && w.normalized_power > 0
        ? w.normalized_power
        : null;
    const workKj =
      sport === "bike" && avgPowerW && durSec
        ? Math.round(((avgPowerW * durSec) / 1000) * 10) / 10
        : null;
    const avgHr = typeof w.avg_hr === "number" && w.avg_hr > 0 ? w.avg_hr : null;
    const rpe = typeof w.rpe === "number" && w.rpe >= 1 ? Math.round(w.rpe) : null;
    const trimp =
      durSec && avgHr
        ? computeTrimp(durSec, avgHr, thresholds.restingHr, thresholds.maxHr, currentProfile.sex)
        : null;
    const srpe = durSec && rpe ? computeSrpe(durSec, rpe) : null;
    const stream = streamsMap.get(numId) ?? null;

    const analytics = computeWorkoutAnalytics({
      sport,
      durationSec: durSec ?? (Number(w.planned_duration_sec) || 0),
      avgHr,
      streams: stream,
      thresholds,
    });

    const notesParts = [w.description, w.feeling_notes].filter(
      (x): x is string => typeof x === "string" && x.trim().length > 0
    );

    const row = {
      id,
      date: String(w.date),
      startedAt: null,
      sport,
      status,
      title: String(w.title || "Séance"),
      notes: notesParts.length > 0 ? notesParts.join("\n") : null,
      plannedDurationSec: typeof w.planned_duration_sec === "number" ? Math.round(w.planned_duration_sec) : null,
      plannedDistanceM: typeof w.planned_distance_m === "number" ? w.planned_distance_m : null,
      plannedElevationM: null,
      plannedTss: typeof w.planned_tss === "number" ? w.planned_tss : null,
      structureJson: null,
      durationSec: durSec,
      movingDurationSec: durSec,
      distanceM: typeof w.actual_distance_m === "number" ? w.actual_distance_m : null,
      elevationGainM: typeof w.elevation_gain_m === "number" ? w.elevation_gain_m : null,
      avgHr,
      maxHr: typeof w.max_hr === "number" ? w.max_hr : null,
      avgPowerW,
      normalizedPowerW,
      workKj,
      avgPaceSecKm: typeof w.avg_pace_sec_per_km === "number" ? w.avg_pace_sec_per_km : null,
      ngpSecKm: null,
      avgCadence: null,
      tss: typeof w.tss === "number" ? w.tss : null,
      intensityFactor: typeof w.intensity_factor === "number" ? w.intensity_factor : null,
      trimp,
      rpe,
      srpe,
      caloriesKcal: null,
      strengthSetsJson: null,
      analyticsVersion: WORKOUT_ANALYTICS_VERSION,
      analyticsJson: JSON.stringify(analytics),
      source: mapSource(w.source as string | null),
      externalId: null,
      fileHash: typeof w.file_hash === "string" && w.file_hash.trim() ? w.file_hash.trim() : null,
      createdAt: String(w.created_at || new Date().toISOString()),
      updatedAt: new Date().toISOString(),
    };

    await dst
      .insert(workouts)
      .values(row)
      .onConflictDoNothing()
      .run();
    importedWorkouts++;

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
      importedStreams++;
    }
  }

  // 4. Migrate daily_wellness
  const v1Wellness = src.prepare("SELECT * FROM daily_wellness").all() as Array<Record<string, unknown>>;
  for (const dw of v1Wellness) {
    const date = String(dw.date);
    await dst
      .insert(dailyWellness)
      .values({
        date,
        sleepDurationMin:
          typeof dw.sleep_hours === "number" ? Math.round(dw.sleep_hours * 60) : null,
        sleepQuality: typeof dw.sleep_quality === "number" ? Math.round(dw.sleep_quality) : null,
        restingHr: typeof dw.resting_hr === "number" ? Math.round(dw.resting_hr) : null,
        hrvMs: typeof dw.hrv_ms === "number" ? dw.hrv_ms : null,
        energy: typeof dw.energy_score === "number" ? Math.round(dw.energy_score) : null,
        soreness: typeof dw.soreness_score === "number" ? Math.round(dw.soreness_score) : null,
        weightKg: typeof dw.weight_kg === "number" ? dw.weight_kg : null,
        rawSteps: null,
        notes: (dw.notes as string) ?? null,
        updatedAt: String(dw.updated_at || new Date().toISOString()),
      })
      .onConflictDoUpdate({
        target: dailyWellness.date,
        set: {
          sleepDurationMin:
            typeof dw.sleep_hours === "number" ? Math.round(dw.sleep_hours * 60) : null,
          sleepQuality: typeof dw.sleep_quality === "number" ? Math.round(dw.sleep_quality) : null,
          restingHr: typeof dw.resting_hr === "number" ? Math.round(dw.resting_hr) : null,
          hrvMs: typeof dw.hrv_ms === "number" ? dw.hrv_ms : null,
          energy: typeof dw.energy_score === "number" ? Math.round(dw.energy_score) : null,
          soreness: typeof dw.soreness_score === "number" ? Math.round(dw.soreness_score) : null,
          weightKg: typeof dw.weight_kg === "number" ? dw.weight_kg : null,
          notes: (dw.notes as string) ?? null,
        },
      })
      .run();
  }

  // 5. Migrate daily_nutrition -> daily_nutrition + nutrition_entries + daily_wellness.rawSteps
  let importedEntries = 0;
  for (const nr of v1NutriRows) {
    const date = String(nr.date);
    if (typeof nr.steps === "number" && nr.steps > 0) {
      await dst
        .insert(dailyWellness)
        .values({ date, rawSteps: Math.round(nr.steps) })
        .onConflictDoUpdate({
          target: dailyWellness.date,
          set: { rawSteps: Math.round(nr.steps) },
        })
        .run();
    }

    await dst
      .insert(dailyNutrition)
      .values({
        date,
        tefModeOverride:
          nr.tef_mode_override === "fixed_point" || nr.tef_mode_override === "real_intake"
            ? nr.tef_mode_override
            : null,
        kcalOffsetOverride:
          typeof nr.target_delta_kcal_override === "number"
            ? Math.round(nr.target_delta_kcal_override)
            : null,
        autoDeductStepsOverride:
          typeof nr.deduct_sport_steps === "number" ? nr.deduct_sport_steps === 1 : null,
        notes: (nr.notes as string) ?? null,
        updatedAt: String(nr.updated_at || new Date().toISOString()),
      })
      .onConflictDoNothing()
      .run();

    let entriesInsertedForDate = 0;
    if (typeof nr.intake_entries_json === "string" && nr.intake_entries_json.trim()) {
      try {
        const list = JSON.parse(nr.intake_entries_json) as Array<Record<string, unknown>>;
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          const directKcal = Number(item.directKcal) || 0;
          const p = Number(item.proteinG) || 0;
          const cm = Number(item.carbsMealG) || 0;
          const ce = Number(item.carbsEffortG) || 0;
          const f = Number(item.fatG) || 0;
          const entryType =
            directKcal > 0 ? "direct_kcal" : ce > 0 && p === 0 && cm === 0 ? "effort_carbs" : "macros";
          await dst
            .insert(nutritionEntries)
            .values({
              id: `v1-${date}-${i}`,
              date,
              loggedAt: String(item.createdAt || `${date}T12:00:00Z`),
              label: String(item.label || "Repas"),
              entryType,
              source: "manual",
              proteinG: p,
              carbsMealG: cm,
              carbsEffortG: ce,
              fatG: f,
              directKcal,
              compositionNote: null,
            })
            .onConflictDoNothing()
            .run();
          entriesInsertedForDate++;
          importedEntries++;
        }
      } catch {
        // fallback below
      }
    }

    if (entriesInsertedForDate === 0 && typeof nr.direct_kcal === "number" && nr.direct_kcal > 0) {
      await dst
        .insert(nutritionEntries)
        .values({
          id: `v1-${date}-total`,
          date,
          loggedAt: `${date}T20:00:00Z`,
          label: "Total journalier (PlanSport V1)",
          entryType: "direct_kcal",
          source: "manual",
          proteinG: 0,
          carbsMealG: 0,
          carbsEffortG: 0,
          fatG: 0,
          directKcal: nr.direct_kcal,
          compositionNote: null,
        })
        .onConflictDoNothing()
        .run();
      importedEntries++;
    }
  }

  console.log(
    `[DataSport] Migration V1 terminée : profil OK, ${v1History.length} seuils, ${importedWorkouts} séances, ${importedStreams} streams, ${v1Wellness.length} check-in(s), ${v1NutriRows.length} jours nutrition (${importedEntries} apports).`
  );
  src.close();
  getSqlite().close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
