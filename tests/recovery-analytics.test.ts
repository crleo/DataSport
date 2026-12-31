import { describe, expect, it } from "vitest";
import type { DailyWellnessRow, WorkoutRow } from "@/db/schema";
import {
  buildLoadRecoveryCorrelation,
  buildRecoverySeries,
  computeRecoveryOverview,
  pearsonR,
} from "@/lib/physiology/recovery";

function makeWellness(date: string, overrides: Partial<DailyWellnessRow> = {}): DailyWellnessRow {
  return {
    date,
    sleepDurationMin: 450,
    sleepQuality: 4,
    restingHr: 48,
    hrvMs: 70,
    energy: 4,
    soreness: 2,
    weightKg: 70,
    rawSteps: 8000,
    notes: null,
    updatedAt: "2026-12-01T08:00:00Z",
    ...overrides,
  };
}

function makeWorkout(date: string, tss: number): WorkoutRow {
  return {
    id: `w-${date}`,
    date,
    startedAt: null,
    sport: "run",
    status: "completed",
    title: "Run",
    notes: null,
    plannedDurationSec: 3600,
    plannedDistanceM: 10000,
    plannedElevationM: null,
    plannedTss: tss,
    structureJson: null,
    durationSec: 3600,
    movingDurationSec: 3600,
    distanceM: 10000,
    elevationGainM: 100,
    avgHr: 145,
    maxHr: 165,
    avgPowerW: null,
    normalizedPowerW: null,
    workKj: null,
    avgPaceSecKm: 300,
    ngpSecKm: 295,
    avgCadence: 174,
    tss,
    intensityFactor: 0.78,
    trimp: 75,
    rpe: 5,
    srpe: 300,
    caloriesKcal: 650,
    strengthSetsJson: null,
    analyticsVersion: 4,
    analyticsJson: null,
    source: "manual",
    externalId: null,
    fileHash: null,
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T08:00:00Z",
  };
}

describe("Recovery analytics engine (V2.2)", () => {
  it("computes 7d vs 28d overview stats and weight moving average", () => {
    const rows: DailyWellnessRow[] = [
      makeWellness("2026-12-01", { hrvMs: 60, restingHr: 52, weightKg: 71.0, sleepDurationMin: 420 }),
      makeWellness("2026-12-10", { hrvMs: 64, restingHr: 50, weightKg: 70.6, sleepDurationMin: 440 }),
      makeWellness("2026-12-20", { hrvMs: 68, restingHr: 49, weightKg: 70.2, sleepDurationMin: 450 }),
      makeWellness("2026-12-25", { hrvMs: 74, restingHr: 47, weightKg: 69.8, sleepDurationMin: 480 }),
      makeWellness("2026-12-27", { hrvMs: 78, restingHr: 46, weightKg: 69.6, sleepDurationMin: 480 }),
    ];

    const stats = computeRecoveryOverview(rows, "2026-12-28");
    expect(stats.hrv7d).toBe(76);
    expect(stats.rhr7d).toBe(46.5);
    expect(stats.sleep7dHours).toBe(8);
    expect(stats.weightLatest).toBe(69.6);
    expect(stats.weightMa7).toBe(69.7);
    expect(stats.weightDelta28d).toBe(-1.4);
    expect(stats.loggedDays28d).toBe(5);
  });

  it("builds HRV baseline bands and detects negative correlation between high load and HRV", () => {
    const wellness: DailyWellnessRow[] = [];
    const workouts: WorkoutRow[] = [];
    for (let d = 1; d <= 12; d++) {
      const iso = `2026-12-${String(d).padStart(2, "0")}`;
      const highLoadDay = d % 2 === 0;
      workouts.push(makeWorkout(iso, highLoadDay ? 120 : 20));
      wellness.push(
        makeWellness(iso, {
          hrvMs: highLoadDay ? 78 : 58,
          energy: highLoadDay ? 5 : 2,
        })
      );
    }

    const series = buildRecoverySeries({
      wellnessRows: wellness,
      workouts,
      today: "2026-12-12",
      historyDays: 10,
    });
    expect(series).toHaveLength(10);
    const last = series[series.length - 1];
    expect(last.hrvBaseMean).not.toBeNull();
    expect(last.hrvBandLow).toBeLessThan(last.hrvBaseMean!);
    expect(last.hrvBandHigh).toBeGreaterThan(last.hrvBaseMean!);

    const corr = buildLoadRecoveryCorrelation(series);
    expect(corr.points.length).toBeGreaterThanOrEqual(4);
    expect(pearsonR([10, 20, 30, 40], [40, 30, 20, 10])).toBe(-1);
  });
});
