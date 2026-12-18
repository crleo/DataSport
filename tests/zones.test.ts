import { describe, expect, it } from "vitest";
import {
  classifyHrZone,
  classifyPaceZone,
  classifyPowerZone,
  estimateHrThresholds,
  estimateRunThresholdsFromRace,
  estimateVdotFromLt2Pace,
  estimateVdotFromRace,
  predictRaceTimeSec,
  resolveThresholdsAtDate,
} from "@/lib/physiology/zones";
import type { AthleteProfileRow, ThresholdHistoryRow } from "@/db/schema";

const mockProfile: AthleteProfileRow = {
  id: 1,
  birthDate: "1992-05-10",
  sex: "M",
  heightCm: 178,
  weightKg: 70,
  runLt1Hr: 148,
  runLt2Hr: 172,
  runLt1PaceSec: 300,
  runLt2PaceSec: 245,
  vdot: 52,
  bikeLt1Hr: 140,
  bikeLt2Hr: 165,
  bikeLt1Watts: 200,
  bikeLt2Watts: 270,
  swimCssSec100m: 105,
  restingHr: 48,
  maxHr: 190,
  postureFactor: 1.1,
  cyclingEfficiency: 0.23,
  tefMode: "fixed_point",
  targetProtGKg: 1.8,
  minFatGKg: 1.1,
  minFatDejPct: 0.2,
  kcalOffset: 0,
  autoDeductSportSteps: true,
  dejConstantsJson: null,
  goalName: null,
  goalDate: null,
  goalSport: null,
  aiProvider: "gemini",
  geminiApiKeyOverride: null,
  geminiModelOverride: null,
  openaiBaseUrl: null,
  openaiApiKeyOverride: null,
  openaiModel: null,
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("3-Zone Physiological Model (zones.ts)", () => {
  it("classifies HR into Z1 (<LT1), Z2 (LT1-LT2), Z3 (>LT2)", () => {
    expect(classifyHrZone(147, 148, 172)).toBe("Z1");
    expect(classifyHrZone(148, 148, 172)).toBe("Z2");
    expect(classifyHrZone(172, 148, 172)).toBe("Z2");
    expect(classifyHrZone(173, 148, 172)).toBe("Z3");
  });

  it("classifies Power into Z1, Z2, Z3", () => {
    expect(classifyPowerZone(199, 200, 270)).toBe("Z1");
    expect(classifyPowerZone(200, 200, 270)).toBe("Z2");
    expect(classifyPowerZone(270, 200, 270)).toBe("Z2");
    expect(classifyPowerZone(271, 200, 270)).toBe("Z3");
  });

  it("classifies Pace (sec/km) properly where smaller sec/km is faster", () => {
    expect(classifyPaceZone(315, 300, 245)).toBe("Z1");
    expect(classifyPaceZone(300, 300, 245)).toBe("Z2");
    expect(classifyPaceZone(245, 300, 245)).toBe("Z2");
    expect(classifyPaceZone(230, 300, 245)).toBe("Z3");
  });

  it("estimates VDOT ~51.9 for a 40:00 10K", () => {
    const vdot = estimateVdotFromRace(10000, 2400);
    expect(vdot).toBeGreaterThan(50.5);
    expect(vdot).toBeLessThan(53);

    const est = estimateRunThresholdsFromRace(10000, 2400);
    expect(est.runLt2PaceSec).toBeLessThan(est.runLt1PaceSec);
    expect(est.runLt2PaceSec).toBeGreaterThan(235);
    expect(est.runLt2PaceSec).toBeLessThan(265);
  });

  it("resolves historical thresholds valid on a specific date", () => {
    const history: ThresholdHistoryRow[] = [
      {
        id: 1,
        effectiveDate: "2026-01-01",
        runLt1Hr: 145,
        runLt2Hr: 168,
        runLt1PaceSec: 310,
        runLt2PaceSec: 255,
        bikeLt1Hr: 138,
        bikeLt2Hr: 162,
        bikeLt1Watts: 190,
        bikeLt2Watts: 250,
        swimCssSec100m: 110,
        restingHr: 50,
        maxHr: 190,
        note: "Base",
        createdAt: "2026-01-01T00:00:00Z",
      },
      {
        id: 2,
        effectiveDate: "2026-04-01",
        runLt1Hr: 150,
        runLt2Hr: 174,
        runLt1PaceSec: 295,
        runLt2PaceSec: 240,
        bikeLt1Hr: 142,
        bikeLt2Hr: 166,
        bikeLt1Watts: 210,
        bikeLt2Watts: 280,
        swimCssSec100m: 102,
        restingHr: 46,
        maxHr: 190,
        note: "Spring test",
        createdAt: "2026-04-01T00:00:00Z",
      },
    ];

    expect(resolveThresholdsAtDate("2026-02-15", history, mockProfile).bikeLt2Watts).toBe(250);
    expect(resolveThresholdsAtDate("2026-04-01", history, mockProfile).bikeLt2Watts).toBe(280);
    expect(resolveThresholdsAtDate("2026-06-01", history, mockProfile).bikeLt2Watts).toBe(280);
    expect(resolveThresholdsAtDate("2025-11-01", history, mockProfile).bikeLt2Watts).toBe(250);
  });

  it("predicts race equivalences and inverts LT2 pace to VDOT", () => {
    const vdot = estimateVdotFromRace(21098, 5400); // 1h30 half-marathon
    const predHalf = predictRaceTimeSec(vdot, 21098);
    expect(Math.abs(predHalf - 5400)).toBeLessThan(15);

    const predMar = predictRaceTimeSec(vdot, 42195);
    expect(predMar).toBeGreaterThan(10800);
    expect(predMar).toBeLessThan(12000);

    const vdotFromLt2 = estimateVdotFromLt2Pace(235);
    expect(vdotFromLt2).toBeGreaterThan(53);
    expect(vdotFromLt2).toBeLessThan(58);

    const hr = estimateHrThresholds(40, 180);
    expect(hr.runLt1Hr).toBeLessThan(hr.runLt2Hr);
    expect(hr.bikeLt2Hr).toBeLessThan(hr.runLt2Hr);
  });
});
