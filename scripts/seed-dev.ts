import crypto from "node:crypto";
import { getDb, getSqlite } from "../src/db";
import {
  athleteProfile,
  dailyNutrition,
  dailyWellness,
  nutritionEntries,
  nutritionFavorites,
  thresholdHistory,
  workouts,
} from "../src/db/schema";
import { addDays, todayIso } from "../src/lib/date";
import {
  computeWorkoutAnalytics,
  WORKOUT_ANALYTICS_VERSION,
} from "../src/lib/physiology/metrics";
import { profileToThresholds } from "../src/lib/physiology/zones";

async function seed() {
  const db = getDb();
  const today = todayIso();

  await db
    .insert(athleteProfile)
    .values({
      id: 1,
      birthDate: "1992-05-15",
      sex: "M",
      heightCm: 178,
      weightKg: 70.5,
      goalName: "Semi-Marathon Objectif",
      goalDate: addDays(today, 42),
      goalSport: "run",
    })
    .onConflictDoNothing()
    .run();

  const profile = (await db.select().from(athleteProfile).all())[0];
  const thresholds = profileToThresholds(profile);

  await db
    .insert(thresholdHistory)
    .values({
      effectiveDate: addDays(today, -30),
      ...thresholds,
      note: "Seuils initiaux V2",
    })
    .onConflictDoNothing()
    .run();

  const sampleWorkouts = [
    { offset: -5, sport: "run" as const, title: "EF 50 min Z1", dur: 3000, dist: 10000, hr: 142, tss: 48, rpe: 4 },
    { offset: -3, sport: "bike" as const, title: "Endurance vélo 1h30", dur: 5400, dist: 45000, hr: 136, tss: 72, rpe: 5, pow: 195 },
    { offset: -2, sport: "strength" as const, title: "Renfo bas du corps", dur: 2700, dist: null, hr: 120, tss: 35, rpe: 7 },
    { offset: -1, sport: "run" as const, title: "Seuil 3x8 min Z2", dur: 3600, dist: 12200, hr: 162, tss: 74, rpe: 7 },
    { offset: 1, sport: "run" as const, title: "Footing récupération Z1", dur: 2700, dist: 8500, hr: null, tss: 40, rpe: null, planned: true },
    { offset: 3, sport: "bike" as const, title: "Sortie longue 2h Z1/Z2", dur: 7200, dist: 62000, hr: null, tss: 105, rpe: null, planned: true },
  ];

  for (const s of sampleWorkouts) {
    const date = addDays(today, s.offset);
    const analytics = computeWorkoutAnalytics({
      sport: s.sport,
      durationSec: s.dur,
      avgHr: s.hr,
      thresholds,
    });
    await db
      .insert(workouts)
      .values({
        id: crypto.randomUUID(),
        date,
        sport: s.sport,
        status: s.planned ? "planned" : "completed",
        title: s.title,
        plannedDurationSec: s.dur,
        plannedDistanceM: s.dist,
        plannedTss: s.tss,
        durationSec: s.planned ? null : s.dur,
        distanceM: s.planned ? null : s.dist,
        avgHr: s.planned ? null : s.hr,
        avgPowerW: s.planned ? null : (s.pow ?? null),
        tss: s.planned ? null : s.tss,
        rpe: s.rpe,
        srpe: s.rpe ? Math.round((s.dur / 60) * s.rpe) : null,
        analyticsVersion: WORKOUT_ANALYTICS_VERSION,
        analyticsJson: JSON.stringify(analytics),
        source: "manual",
      })
      .run();
  }

  await db
    .insert(dailyWellness)
    .values({
      date: today,
      sleepDurationMin: 465,
      sleepQuality: 4,
      restingHr: 47,
      hrvMs: 74,
      energy: 4,
      soreness: 2,
      weightKg: 70.2,
      rawSteps: 6500,
    })
    .onConflictDoNothing()
    .run();

  await db.insert(dailyNutrition).values({ date: today }).onConflictDoNothing().run();
  await db
    .insert(nutritionEntries)
    .values({
      id: crypto.randomUUID(),
      date: today,
      label: "Porridge avoine, whey & banane",
      entryType: "macros",
      source: "manual",
      proteinG: 34,
      carbsMealG: 78,
      carbsEffortG: 0,
      fatG: 14,
      directKcal: 0,
    })
    .run();

  await db
    .insert(nutritionFavorites)
    .values({
      id: crypto.randomUUID(),
      name: "Porridge avoine, whey & banane",
      entryType: "macros",
      proteinG: 34,
      carbsMealG: 78,
      carbsEffortG: 0,
      fatG: 14,
      directKcal: 0,
      usageCount: 3,
    })
    .run();

  console.log("[PlanSport] Données de démo insérées avec succès.");
  getSqlite().close();
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});
