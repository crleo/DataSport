import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { eq } from "drizzle-orm";
import { getDb, getSqlite } from "@/db";
import {
  dailyMetActivities,
  dailyWellness,
  nutritionEntries,
  nutritionFavorites,
  workouts,
} from "@/db/schema";
import { formatV1SyncSummary, syncFromV1JsonSnapshot } from "@/lib/import/v1-sync";

const tmpDbPath = path.join(os.tmpdir(), `datasport-test-v1sync-${crypto.randomUUID()}.db`);

describe("PlanSport V1 -> DataSport V2 Sync Engine", () => {
  beforeAll(() => {
    process.env.DATABASE_PATH = tmpDbPath;
    globalThis.__plansportSqlite = undefined;
    globalThis.__plansportDb = undefined;
    const db = getDb();
    migrate(db, { migrationsFolder: path.resolve("drizzle") });
  });

  afterAll(() => {
    try {
      globalThis.__plansportSqlite?.close();
    } catch {
      // ignore
    }
    globalThis.__plansportSqlite = undefined;
    globalThis.__plansportDb = undefined;
    for (const suffix of ["", "-wal", "-shm"]) {
      if (fs.existsSync(tmpDbPath + suffix)) {
        fs.unlinkSync(tmpDbPath + suffix);
      }
    }
  });

  it("imports steps, wellness, nutrition entries, MET activities, favorites and deduplicates existing Strava workouts", async () => {
    const db = getDb();

    // Pre-seed a Strava bike workout without power and an existing V2 wellness steps value on one date
    await db
      .insert(workouts)
      .values({
        id: "strava-existing-1",
        date: "2026-12-15",
        sport: "bike",
        status: "completed",
        title: "Home Trainer Strava",
        durationSec: 3600,
        source: "strava",
        externalId: "strava:999",
      })
      .run();

    await db
      .insert(dailyWellness)
      .values({
        date: "2026-12-14",
        rawSteps: 12000,
      })
      .run();

    const snapshot = {
      app: "PlanSport (veloxlog)",
      dailyWellness: [
        {
          date: "2026-12-15",
          sleepHours: 7.5,
          sleepQuality: 4,
          restingHr: 42,
          hrvMs: 92,
          energyScore: 4,
          sorenessScore: 2,
          weightKg: 63.2,
          notes: "Bonne récup",
        },
      ],
      dailyNutrition: [
        {
          date: "2026-12-15",
          steps: 18450,
          deductSportSteps: true,
          tefModeOverride: "actual_grams",
          targetDeltaKcalOverride: -200,
          intakeEntriesJson: [
            { label: "Petit-déj", directKcal: 650, createdAt: "2026-12-15T08:00:00Z" },
            { label: "Gels", carbsEffortG: 60, createdAt: "2026-12-15T11:00:00Z" },
          ],
          extraActivitiesJson: [
            { label: "Marche rapide", category: "Marche", met: 4.3, durationMin: 40, isAmbulatory: true },
          ],
          workoutOverridesJson: {
            "101": { customWatts: 215 },
          },
        },
        {
          date: "2026-12-14",
          steps: 9999,
          directKcal: 2700,
        },
      ],
      nutritionFavorites: [
        { id: 1, label: "Porridge avoine", directKcal: 520 },
      ],
      workouts: [
        {
          id: 101,
          date: "2026-12-15",
          sport: "bike",
          status: "completed",
          title: "Home Trainer V1",
          actualDurationSec: 3550,
          source: "fit",
        },
        {
          id: 102,
          date: "2026-12-13",
          sport: "run",
          status: "completed",
          title: "EF Parc V1",
          actualDurationSec: 2700,
          actualDistanceM: 9000,
          avgHr: 142,
          source: "fit",
        },
      ],
    };

    const s1 = await syncFromV1JsonSnapshot(snapshot, {
      includeWorkouts: true,
      includeProfile: false,
      overwriteExisting: false,
    });

    expect(s1.stepsDays).toBe(1); // 2026-12-15 added; 2026-12-14 preserved existing 12000
    expect(s1.wellnessDays).toBe(1);
    expect(s1.nutritionEntries).toBe(3); // 2 on 12-15 + 1 total on 12-14
    expect(s1.metActivities).toBe(1);
    expect(s1.favorites).toBe(1);
    expect(s1.workoutsImported).toBe(1); // 102 imported
    expect(s1.workoutsSkippedDup).toBe(1); // 101 matched Strava bike workout
    expect(formatV1SyncSummary(s1)).toContain("1 j de pas");

    // Verify steps preserved on 2026-12-14 and imported on 2026-12-15
    const w14 = await db.select().from(dailyWellness).where(eq(dailyWellness.date, "2026-12-14")).get();
    const w15 = await db.select().from(dailyWellness).where(eq(dailyWellness.date, "2026-12-15")).get();
    expect(w14?.rawSteps).toBe(12000);
    expect(w15?.rawSteps).toBe(18450);
    expect(w15?.sleepDurationMin).toBe(450);
    expect(w15?.hrvMs).toBe(92);

    // Verify customWatts backfilled onto matched Strava bike workout
    const bike = await db.select().from(workouts).where(eq(workouts.id, "strava-existing-1")).get();
    expect(bike?.avgPowerW).toBe(215);

    // Verify entries, MET, favorites
    expect((await db.select().from(nutritionEntries).all()).length).toBe(3);
    expect((await db.select().from(dailyMetActivities).all()).length).toBe(1);
    expect((await db.select().from(nutritionFavorites).all()).length).toBe(1);

    // Verify idempotency when running a second time
    const s2 = await syncFromV1JsonSnapshot(snapshot, {
      includeWorkouts: true,
      includeProfile: false,
      overwriteExisting: false,
    });
    expect(s2.stepsDays).toBe(0);
    expect(s2.nutritionEntries).toBe(0);
    expect(s2.metActivities).toBe(0);
    expect(s2.favorites).toBe(0);
    expect(s2.workoutsImported).toBe(0);
    expect(s2.workoutsSkippedDup).toBe(2);

    // Verify overwriteExisting updates steps on 2026-12-14
    await syncFromV1JsonSnapshot(snapshot, {
      includeWorkouts: false,
      includeProfile: false,
      overwriteExisting: true,
    });
    const w14Over = await db.select().from(dailyWellness).where(eq(dailyWellness.date, "2026-12-14")).get();
    expect(w14Over?.rawSteps).toBe(9999);
  });
});
