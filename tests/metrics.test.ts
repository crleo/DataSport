import { describe, expect, it } from "vitest";
import {
  computeAerobicDecoupling,
  computeBikeTss,
  computeHrTss,
  computeNgpSecKm,
  computeNormalizedPower,
  computeRunTss,
  computeStrengthSummary,
  computeTrimp,
  estimateWorkoutFromSteps,
} from "@/lib/physiology/metrics";
import type { ThresholdSnapshot } from "@/lib/physiology/zones";
import type { WorkoutStep } from "@/lib/schemas/workout";

const thresholds: ThresholdSnapshot = {
  runLt1Hr: 148,
  runLt2Hr: 172,
  runLt1PaceSec: 300,
  runLt2PaceSec: 240,
  bikeLt1Hr: 140,
  bikeLt2Hr: 165,
  bikeLt1Watts: 200,
  bikeLt2Watts: 250,
  swimCssSec100m: 105,
  restingHr: 50,
  maxHr: 190,
};

describe("Physiology Metrics Engine (metrics.ts)", () => {
  it("computes Normalized Power equal to constant power and > mean for variable power", () => {
    const constant = Array(120).fill(220);
    expect(computeNormalizedPower(constant)).toBe(220);

    const variable = [
      ...Array(60).fill(150),
      ...Array(60).fill(350),
    ];
    const np = computeNormalizedPower(variable)!;
    expect(np).toBeGreaterThan(250);
    expect(np).toBeLessThan(350);
  });

  it("computes exact 100 TSS for 1 hour at FTP", () => {
    const res = computeBikeTss(3600, 250, 250);
    expect(res.intensityFactor).toBe(1);
    expect(res.tss).toBe(100);
  });

  it("computes exact 100 rTSS for 1 hour at LT2 pace and adjusts uphill NGP faster", () => {
    const flatSpeed = Array(60).fill(4.0); // 250 s/km
    const flatElev = Array(60).fill(100);
    const uphillElev = Array.from({ length: 60 }, (_, i) => 100 + i * 0.2); // 5% uphill
    const flatNgp = computeNgpSecKm(flatSpeed, flatElev)!;
    const uphillNgp = computeNgpSecKm(flatSpeed, uphillElev)!;
    expect(flatNgp).toBeCloseTo(250, 0);
    expect(uphillNgp).toBeLessThan(flatNgp); // faster equivalent flat pace

    expect(computeRunTss(3600, 240, 240).tss).toBe(100);
    expect(computeHrTss(3600, 172, 172).tss).toBe(100);
  });

  it("computes Banister TRIMP and strength tonnage", () => {
    const trimp = computeTrimp(3600, 155, 50, 190, "M");
    expect(trimp).toBeGreaterThan(80);
    expect(trimp).toBeLessThan(160);

    const strength = computeStrengthSummary([
      { exercise: "Squat", region: "lower", sets: 4, reps: 5, loadKg: 100 },
      { exercise: "Gainage", region: "core", sets: 3, reps: 60, loadKg: 0 },
    ]);
    expect(strength.tonnageKg).toBe(2000);
    expect(strength.heavySets).toBe(4);
  });

  it("estimates duration, distance, TSS and zones from unified WorkoutStep[]", () => {
    const steps: WorkoutStep[] = [
      { type: "warmup", durationSec: 900, targetZone: "Z1" },
      {
        type: "repeat",
        repeats: 4,
        steps: [
          { type: "active", durationSec: 300, targetZone: "Z3" },
          { type: "recovery", durationSec: 120, targetZone: "Z1" },
        ],
      },
      { type: "cooldown", durationSec: 600, targetZone: "Z1" },
    ];
    const est = estimateWorkoutFromSteps(steps, "run", thresholds);
    expect(est.durationSec).toBe(900 + 4 * 420 + 600);
    expect(est.zoneSec.z3).toBe(1200);
    expect(est.zoneSec.z1).toBe(900 + 480 + 600);
    expect(est.tss).toBeGreaterThan(50);
  });

  it("computes positive aerobic decoupling when HR drifts up at constant power", () => {
    const n = 200;
    const t = Array.from({ length: n }, (_, i) => i);
    const power = Array(n).fill(200);
    const hr = [...Array(100).fill(140), ...Array(100).fill(154)]; // +10% HR drift
    const res = computeAerobicDecoupling({ t, power, hr }, "bike");
    expect(res.decouplingPct).toBeGreaterThan(8.5);
    expect(res.decouplingPct).toBeLessThan(9.5);
  });
});
