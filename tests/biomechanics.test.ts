import { describe, expect, it } from "vitest";
import {
  computeAutoSplits,
  computeBiomechanicsAndDurability,
  normalizeRunCadenceSpm,
  normalizeRunCadenceStreamSpm,
} from "@/lib/physiology/biomechanics";
import { buildSessionDiagnosis, computeSameSportBaseline28d } from "@/lib/physiology/labs";
import type { WorkoutRow } from "@/db/schema";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";

describe("biomechanics, economy & durability engine", () => {
  it("normalizes single-leg FIT running cadence to spm without double-multiplying slow trail walks", () => {
    expect(normalizeRunCadenceSpm(86)).toBe(172);
    expect(normalizeRunCadenceSpm(176)).toBe(176);
    expect(normalizeRunCadenceSpm(30)).toBe(60); // slow steep uphill hike
    expect(normalizeRunCadenceSpm(10)).toBeNull(); // noise
    expect(normalizeRunCadenceSpm(null)).toBeNull();

    // Raw single-leg trail stream (uphill walk 48 rpm + flat run 86 rpm + pause 0)
    expect(normalizeRunCadenceStreamSpm([48, 52, 84, 86, 87, 0, null])).toEqual([
      96, 104, 168, 172, 174, null, null,
    ]);
    // Already-normalized full spm trail stream must NOT double-multiply 96/104 uphill samples!
    expect(normalizeRunCadenceStreamSpm([96, 104, 168, 172, 174, null])).toEqual([
      96, 104, 168, 172, 174, null,
    ]);
  });

  it("computes stride length, vertical ratio, economy & durability drift for a run", () => {
    const n = 2400; // 40 min at 1s sampling
    const t = Array.from({ length: n }, (_, i) => i);
    // 1st half: 3.5 m/s @ 175 spm (stride 1.20m), HR 145
    // 2nd half: 3.35 m/s @ 174 spm (stride ~1.155m), HR 156
    const speed = t.map((sec) => (sec < 1200 ? 3.5 : 3.35));
    const hr = t.map((sec) => (sec < 1200 ? 145 : 156));
    const cadence = t.map((sec) => (sec < 1200 ? 87.5 : 87)); // FIT single-leg
    const verticalOscCm = t.map(() => 8.4);
    const gctMs = t.map((sec) => (sec < 1200 ? 232 : 246));

    const streams: WorkoutStreamsData = {
      t,
      speed,
      hr,
      cadence,
      verticalOscCm,
      gctMs,
    };

    const res = computeBiomechanicsAndDurability({
      sport: "run",
      durationSec: n,
      distanceM: 8220,
      avgHr: 150.5,
      avgPaceSecKm: 292,
      weightKg: 70,
      decouplingPct: 8.5,
      efficiencyFactor: 1.36,
      streams,
    });

    expect(res.biomechanics.avgCadenceSpm).toBeCloseTo(174.5, 0);
    expect(res.biomechanics.avgStrideLengthM).toBeGreaterThan(1.14);
    expect(res.biomechanics.avgStrideLengthM).toBeLessThan(1.22);
    expect(res.biomechanics.strideLengthSource).toBe("computed");
    expect(res.biomechanics.avgVerticalRatioPct).toBeGreaterThan(6.5);
    expect(res.biomechanics.avgGctMs).toBeGreaterThan(235);
    expect(res.economy.beatsPerKm).toBeGreaterThan(700);
    expect(res.economy.runningEconomyIndex).toBeGreaterThan(40);
    expect(res.durability.hrDriftPct).toBeGreaterThan(5);
    expect(res.durability.strideDriftPct).toBeLessThan(-2);
    expect(res.durability.score).toBeLessThan(70);
  });

  it("computes cycling efficiency, W/kg, VI & durability", () => {
    const res = computeBiomechanicsAndDurability({
      sport: "bike",
      durationSec: 6000,
      distanceM: 52000,
      avgHr: 142,
      avgPowerW: 210,
      normalizedPowerW: 224,
      avgCadence: 88,
      weightKg: 70,
      decouplingPct: 2.8,
      efficiencyFactor: 1.58,
      sessionDynamics: { avgLrBalancePct: 50.4 },
    });

    expect(res.economy.cyclingEfWPerBpm).toBeCloseTo(1.58, 2);
    expect(res.economy.bikeWPerKg).toBeCloseTo(3.2, 2);
    expect(res.biomechanics.variabilityIndex).toBeCloseTo(1.07, 2);
    expect(res.biomechanics.avgBikeCadenceRpm).toBe(88);
    expect(res.biomechanics.avgLrBalancePct).toBe(50.4);
    expect(res.durability.isLongSession).toBe(true);
  });

  it("generates automatic 1 km splits from speed & HR streams", () => {
    const n = 900; // 900s * 3.5 m/s = 3150 m -> 3 full km splits
    const streams: WorkoutStreamsData = {
      t: Array.from({ length: n }, (_, i) => i),
      speed: Array.from({ length: n }, () => 3.5),
      hr: Array.from({ length: n }, () => 150),
      cadence: Array.from({ length: n }, () => 176),
    };
    const splits = computeAutoSplits(streams, "run");
    expect(splits.length).toBe(3);
    expect(splits[0].distanceM).toBeGreaterThanOrEqual(990);
    expect(splits[0].avgStrideLengthM).toBeCloseTo(1.19, 1);
  });

  it("produces concise French session diagnostics with 28d baseline deltas", () => {
    const fakeWorkout = {
      id: "w1",
      date: "2026-12-20",
      sport: "run",
      status: "completed",
      title: "Sortie longue",
      durationSec: 4200,
      distanceM: 14000,
      avgHr: 146,
      avgPaceSecKm: 300,
    } as WorkoutRow;

    const baseline = computeSameSportBaseline28d(fakeWorkout, []);
    const diagnosis = buildSessionDiagnosis(
      fakeWorkout,
      {
        version: 3,
        zoneSec: { z1: 3800, z2: 400, z3: 0 },
        zoneSource: "hr",
        decouplingPct: 2.4,
        efficiencyFactor: 1.37,
        mechanicalTonnageKg: 0,
        heavyStrengthSets: 0,
        neuromuscularMin: 0,
        biomechanics: {
          avgCadenceSpm: 176,
          avgStrideLengthM: 1.15,
          strideLengthSource: "fit",
          avgVerticalOscCm: 8.1,
          avgVerticalRatioPct: 7.0,
          avgGctMs: 234,
          avgGctBalancePct: 50.1,
          avgRunningPowerW: null,
          avgBikeCadenceRpm: null,
          avgLrBalancePct: null,
          variabilityIndex: null,
          avgTempC: 12,
        },
        durability: {
          score: 91,
          isLongSession: true,
          firstHalfAvgHr: 144,
          secondHalfAvgHr: 148,
          hrDriftPct: 2.8,
          firstHalfPaceSecKm: 300,
          secondHalfPaceSecKm: 301,
          paceDriftPct: 0.3,
          firstHalfPowerW: null,
          secondHalfPowerW: null,
          powerDriftPct: null,
          firstHalfCadence: 176,
          secondHalfCadence: 176,
          cadenceDriftPct: 0,
          firstHalfStrideM: 1.16,
          secondHalfStrideM: 1.15,
          strideDriftPct: -0.9,
          firstHalfGctMs: 233,
          secondHalfGctMs: 236,
          gctDriftPct: 1.3,
        },
      },
      baseline
    );

    expect(diagnosis.length).toBeGreaterThanOrEqual(2);
    expect(diagnosis[0].tone).toBe("good");
  });
});
