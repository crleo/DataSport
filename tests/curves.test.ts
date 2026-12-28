import { describe, expect, it } from "vitest";
import {
  aggregateBikeMmp,
  aggregateDistributionBins,
  aggregateFatigueDecay,
  aggregateRunPaceCurve,
  aggregateRunScatter,
  computeWorkoutCurves,
} from "@/lib/physiology/curves";
import type { WorkoutRow } from "@/db/schema";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import type { ThresholdSnapshot } from "@/lib/physiology/zones";

const THRESHOLDS: ThresholdSnapshot = {
  runLt1Hr: 148,
  runLt2Hr: 172,
  runLt1PaceSec: 300,
  runLt2PaceSec: 245,
  bikeLt1Hr: 140,
  bikeLt2Hr: 165,
  bikeLt1Watts: 200,
  bikeLt2Watts: 270,
  swimCssSec100m: 105,
  restingHr: 48,
  maxHr: 190,
};

describe("curves, CP/CS, distribution, scatter & fatigue decay", () => {
  it("computes bike MMP, CP/W', 25W bins, 5-min scatter blocks & kJ decay", () => {
    const n = 2400; // 40 min
    const t = Array.from({ length: n }, (_, i) => i);
    // 5 min @ 310W + 35 min @ 240W (gives realistic CP ~ 230-260W & W')
    const power = t.map((s) => (s < 300 ? 310 : 240));
    const hr = t.map((s) => (s < 300 ? 168 : 148));
    const streams: WorkoutStreamsData = { t, power, hr };

    const curves = computeWorkoutCurves({ sport: "bike", streams });
    expect(curves.powerCurve?.["300"]).toBe(310);
    expect(curves.powerCurve?.["1200"]).toBeGreaterThanOrEqual(240);
    expect(curves.bikeBlockPoints?.length).toBeGreaterThanOrEqual(6);
    expect(Object.keys(curves.powerBinsSec ?? {}).length).toBeGreaterThan(0);
    expect(Object.keys(curves.bikeKjDecay ?? {}).length).toBeGreaterThan(0);

    const workout = {
      id: "b1",
      date: "2026-12-20",
      sport: "bike",
      status: "completed",
      title: "Sortie seuil vélo",
    } as WorkoutRow;

    const model = aggregateBikeMmp([{ workout, curves }], "2026-12-28", 90, 70);
    expect(model.eFtpW).toBeGreaterThan(220);
    expect(model.cpW).toBeGreaterThan(200);
    expect(model.points.find((p) => p.sec === 300)?.periodW).toBe(310);

    const bins = aggregateDistributionBins([{ workout, curves }], "2026-12-28", 90, "bike", THRESHOLDS);
    expect(bins.some((b) => b.key === 225 || b.key === 250)).toBe(true);
  });

  it("computes run pace curve, Critical Speed predictions, km scatter & distance decay", () => {
    const n = 2400; // 40 min
    const t = Array.from({ length: n }, (_, i) => i);
    // 5 min fast @ 4.5 m/s (3:42/km) then 35 min steady @ 3.6 m/s (4:38/km) -> ~8.9 km total
    const speed = t.map((s) => (s < 300 ? 4.5 : 3.6));
    const hr = t.map((s) => (s < 300 ? 174 : s < 1500 ? 148 : 155));
    const streams: WorkoutStreamsData = { t, speed, hr };

    const curves = computeWorkoutCurves({ sport: "run", streams });
    expect(curves.paceCurve?.["300"]).toBeCloseTo(222.2, 0);
    expect(curves.runKmPoints?.length).toBeGreaterThanOrEqual(8);
    expect(curves.runKmPoints?.[0].kmIndex).toBe(1);
    expect(curves.runKmPoints?.[3].kmIndex).toBe(4);

    const workout = {
      id: "r1",
      date: "2026-12-22",
      sport: "run",
      status: "completed",
      title: "Tempo 9 km",
    } as WorkoutRow;

    const model = aggregateRunPaceCurve([{ workout, curves }], "2026-12-28", 90, 84);
    expect(model.csPaceSecKm).toBeGreaterThan(220);
    expect(model.csPaceSecKm).toBeLessThan(300);
    expect(model.predictions.length).toBe(4);
    expect(model.predictions[0].label).toBe("5 km");

    const scatter = aggregateRunScatter([{ workout, curves }], "2026-12-28", 90);
    expect(scatter.filter((p) => p.kmIndex > 3).length).toBeGreaterThanOrEqual(5);
    expect(scatter[0].isRecent30d).toBe(true);

    const decay = aggregateFatigueDecay([{ workout, curves }], "2026-12-28", 90, "run");
    expect(decay.length).toBeGreaterThanOrEqual(2);
    expect(decay[0].retentionPct).toBe(100);
  });
});
