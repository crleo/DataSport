import { describe, expect, it } from "vitest";
import {
  analyzePastActivitiesForThresholds,
  estimateBikeFromTest,
  estimateRunFromRecord,
  estimateSwimCss,
  type ActivityPerfSummary,
} from "@/lib/physiology/performance-estimator";
import { formatPaceInput, parsePaceInput } from "@/lib/utils";

describe("performance estimator & ergonomic pace helpers", () => {
  it("parses and formats mm:ss paces accurately", () => {
    expect(parsePaceInput("4:35")).toBe(275);
    expect(parsePaceInput("1'45")).toBe(105);
    expect(parsePaceInput("300")).toBe(300);
    expect(parsePaceInput("4:75")).toBeNull();
    expect(formatPaceInput(275)).toBe("4:35");
    expect(formatPaceInput(105)).toBe("1:45");
  });

  it("estimates running thresholds & race times from a recent 10 km PR", () => {
    const est = estimateRunFromRecord(10000, 40 * 60); // 40:00 10k
    expect(est).not.toBeNull();
    expect(est!.vdot).toBeGreaterThan(50);
    expect(est!.vdot).toBeLessThan(54);
    expect(est!.dHalfSec).toBeGreaterThan(84 * 60);
    expect(est!.dHalfSec).toBeLessThan(93 * 60);
    expect(est!.runLt2PaceSec).toBeLessThan(est!.runLt1PaceSec);
  });

  it("estimates Bike FTP/LT1 and Swim CSS from standard tests", () => {
    const bike = estimateBikeFromTest({ mode: "test20", watts: 280, weightKg: 70 });
    expect(bike).not.toBeNull();
    expect(bike!.ftpWatts).toBe(266);
    expect(bike!.lt1Watts).toBe(200);
    expect(bike!.wPerKg).toBe(3.8);

    const css = estimateSwimCss({
      mode: "css400_200",
      t400Sec: 420, // 7:00
      t200Sec: 200, // 3:20
    });
    expect(css).toBe(110); // (420-200)/2 = 1:50/100m
  });

  it("scans past activities within window and detects run/bike/swim/HR estimates", () => {
    const activities: ActivityPerfSummary[] = [
      {
        id: "r1",
        date: "2026-06-20",
        sport: "run",
        title: "10 km course officielle",
        durationSec: 2460, // 41:00
        distanceM: 10000,
        avgPaceSecKm: 246,
        avgPowerW: null,
        normalizedPowerW: null,
        avgHr: 175,
        maxHr: 192,
      },
      {
        id: "b1",
        date: "2026-06-15",
        sport: "bike",
        title: "Test FTP 20 min",
        durationSec: 1500,
        distanceM: 14000,
        avgPaceSecKm: null,
        avgPowerW: 270,
        normalizedPowerW: 280,
        avgHr: 168,
        maxHr: 184,
      },
      {
        id: "s1",
        date: "2026-06-10",
        sport: "swim",
        title: "1000m chrono piscine",
        durationSec: 1050, // 1:45/100m
        distanceM: 1000,
        avgPaceSecKm: null,
        avgPowerW: null,
        normalizedPowerW: null,
        avgHr: null,
        maxHr: null,
      },
      {
        id: "old",
        date: "2025-01-10",
        sport: "run",
        title: "Ancien 10k très rapide",
        durationSec: 2000,
        distanceM: 10000,
        avgPaceSecKm: 200,
        avgPowerW: null,
        normalizedPowerW: null,
        avgHr: 180,
        maxHr: 198,
      },
    ];

    const analysis90d = analyzePastActivitiesForThresholds({
      activities,
      window: "90d",
      weightKg: 70,
      latestRestingHr: 48,
      refToday: "2026-07-01",
    });

    expect(analysis90d.scannedCount).toBe(3); // excludes 2025 activity
    expect(analysis90d.run?.sourceTitle).toBe("10 km course officielle");
    expect(analysis90d.bike?.ftpWatts).toBe(266);
    expect(analysis90d.swim?.cssSec100m).toBe(105);
    expect(analysis90d.hr?.observedMaxHr).toBe(192);
  });
});
