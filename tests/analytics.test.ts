import { describe, expect, it } from "vitest";
import {
  computeFosterMonotony,
  computeLoad3d,
  computePmcSeries,
  computeWeeklyVolume,
  computeZoneDistribution,
} from "@/lib/physiology/analytics";
import type { WorkoutRow } from "@/db/schema";

function makeCompleted(date: string, overrides: Partial<WorkoutRow> = {}): WorkoutRow {
  return {
    id: `w-${date}-${Math.random()}`,
    date,
    startedAt: null,
    sport: "run",
    status: "completed",
    title: "Séance",
    notes: null,
    plannedDurationSec: 3600,
    plannedDistanceM: 10000,
    plannedElevationM: null,
    plannedTss: 60,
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
    avgPaceSecKm: 360,
    ngpSecKm: null,
    avgCadence: null,
    tss: 60,
    intensityFactor: 0.78,
    trimp: 80,
    rpe: 5,
    srpe: 300,
    caloriesKcal: 650,
    strengthSetsJson: null,
    analyticsVersion: 2,
    analyticsJson: JSON.stringify({
      version: 2,
      zoneSec: { z1: 3000, z2: 180, z3: 420 },
      zoneSource: "hr",
      decouplingPct: 3.2,
      efficiencyFactor: 1.4,
      mechanicalTonnageKg: 0,
      heavyStrengthSets: 0,
      neuromuscularMin: 7,
    }),
    source: "manual",
    externalId: null,
    fileHash: null,
    createdAt: `${date}T08:00:00Z`,
    updatedAt: `${date}T08:00:00Z`,
    ...overrides,
  };
}

describe("Analytics Engine (analytics.ts)", () => {
  it("computes PMC (CTL/ATL/TSB/ACWR) with planned future projection", () => {
    const today = "2026-06-15";
    const list: WorkoutRow[] = [
      makeCompleted("2026-06-10", { tss: 80 }),
      makeCompleted("2026-06-12", { tss: 90 }),
      makeCompleted("2026-06-14", { tss: 100 }),
      makeCompleted("2026-06-17", { status: "planned", tss: null, plannedTss: 120 }),
    ];

    const res = computePmcSeries({ workouts: list, today, historyDays: 14, projectionDays: 7 });
    expect(res.current.atl).toBeGreaterThan(res.current.ctl);
    expect(res.current.tsb).toBeLessThan(0);
    expect(res.series.some((p) => p.isProjection && p.date === "2026-06-17" && p.tss === 120)).toBe(true);
  });

  it("classifies polarized 3-zone TID (>=75% Z1 and Z3 > Z2)", () => {
    const today = "2026-06-15";
    const list = [
      makeCompleted("2026-06-12"),
      makeCompleted("2026-06-14"),
    ];
    const z = computeZoneDistribution(list, today, 7);
    expect(z.z1Pct).toBeGreaterThan(75);
    expect(z.z3Pct).toBeGreaterThan(z.z2Pct);
    expect(z.tidModel).toBe("Polarisé");
  });

  it("triggers Foster monotony alert (> 2.0) when daily loads are uniform", () => {
    const today = "2026-06-15";
    const uniformWeek = [
      "2026-06-09",
      "2026-06-10",
      "2026-06-11",
      "2026-06-12",
      "2026-06-13",
      "2026-06-14",
      "2026-06-15",
    ].map((d) => makeCompleted(d, { srpe: 300 }));

    const foster = computeFosterMonotony(uniformWeek, today);
    expect(foster.monotony).toBeGreaterThan(2.0);
    expect(foster.alertHighMonotony).toBe(true);

    const load3d = computeLoad3d(uniformWeek, today, 7);
    expect(load3d.mechanical.runKm).toBe(70);
    expect(load3d.metabolic.tss).toBe(420);

    const vol = computeWeeklyVolume(uniformWeek, today, 4);
    expect(vol.length).toBe(4);
    expect(vol.reduce((s, b) => s + b.totalKm, 0)).toBe(70);
  });
});
