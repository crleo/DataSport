import { describe, expect, it } from "vitest";
import { generateLocalTrainingPlan } from "@/lib/training/local-plan-engine";

const PHYS = {
  runLt1PaceSec: 300,
  runLt2PaceSec: 245,
  bikeLt1Watts: 205,
  bikeLt2Watts: 270,
  swimCssSec100m: 105,
  runLt1Hr: 148,
  runLt2Hr: 172,
  vdot: 51,
};

describe("advanced physiological plan engine", () => {
  it("supports Polarized, Pyramidal, and Adaptive Double Threshold with AM/PM double day", () => {
    const polarized = generateLocalTrainingPlan(
      {
        raceName: "10 km de Lyon",
        disciplineMode: "run_trail",
        sport: "run",
        goalDate: "2026-09-20",
        distanceKm: 10,
        method: "polarized",
        maxHoursPerWeek: 6.5,
        runSessions: 4,
        strengthSessions: 1,
        crossTrainSessions: 1,
        crossTrainSport: "bike",
        isFlexible: true,
      },
      PHYS,
      "2026-07-06"
    );

    expect(polarized.metadata.method).toBe("polarized");
    expect(polarized.sessions.some((s) => s.purposeCategory === "speed_vo2")).toBe(true);
    expect(polarized.sessions.some((s) => s.sport === "bike")).toBe(true);
    expect(polarized.sessions.some((s) => s.sport === "strength")).toBe(true);
    expect(polarized.sessions.every((s) => s.purposeExplanation.length > 20)).toBe(true);

    const pyramidal = generateLocalTrainingPlan(
      {
        raceName: "Marathon de Paris",
        disciplineMode: "run_trail",
        sport: "run",
        goalDate: "2026-10-18",
        distanceKm: 42.2,
        method: "pyramidal",
        maxHoursPerWeek: 8,
        runSessions: 4,
        strengthSessions: 1,
        crossTrainSessions: 0,
        isFlexible: true,
      },
      PHYS,
      "2026-07-06"
    );
    expect(pyramidal.metadata.method).toBe("pyramidal");
    expect(pyramidal.sessions.some((s) => s.purposeCategory === "lt2_threshold")).toBe(true);

    const doubleThreshold = generateLocalTrainingPlan(
      {
        raceName: "Semi Objectif 1h22",
        disciplineMode: "run_trail",
        sport: "run",
        goalDate: "2026-09-27",
        distanceKm: 21.1,
        method: "double_threshold",
        allowDoubleDay: true,
        maxHoursPerWeek: 9,
        runSessions: 5,
        strengthSessions: 1,
        crossTrainSessions: 0,
        isFlexible: false,
      },
      PHYS,
      "2026-07-06"
    );

    expect(doubleThreshold.metadata.allowDoubleDay).toBe(true);
    expect(doubleThreshold.sessions.some((s) => s.daySlot === "AM")).toBe(true);
    expect(doubleThreshold.sessions.some((s) => s.daySlot === "PM")).toBe(true);
    expect(
      doubleThreshold.sessions.some((s) => s.purposeCategory === "lt1_threshold")
    ).toBe(true);
    expect(
      doubleThreshold.sessions.some((s) => s.purposeCategory === "lt2_threshold")
    ).toBe(true);
  });

  it("generates Triathlon S/M/L/XL plans and shifts volume according to volumeFocus", () => {
    const baseInput = {
      raceName: "Triathlon L Vichy",
      disciplineMode: "triathlon" as const,
      sport: "other" as const,
      triathlonFormat: "L" as const,
      goalDate: "2026-10-04",
      method: "pyramidal" as const,
      maxHoursPerWeek: 12,
      swimSessions: 2,
      bikeSessions: 3,
      runSessions: 3,
      strengthSessions: 1,
      isFlexible: true,
    };

    const runFocus = generateLocalTrainingPlan(
      { ...baseInput, volumeFocus: "run" },
      PHYS,
      "2026-07-06"
    );
    const bikeFocus = generateLocalTrainingPlan(
      { ...baseInput, volumeFocus: "bike" },
      PHYS,
      "2026-07-06"
    );
    const swimFocus = generateLocalTrainingPlan(
      { ...baseInput, volumeFocus: "swim" },
      PHYS,
      "2026-07-06"
    );

    const sumSport = (draft: typeof runFocus, sport: "run" | "bike" | "swim") =>
      draft.metadata.weeklyMetrics.reduce((acc, w) => acc + w.bySportMin[sport], 0);

    expect(sumSport(runFocus, "run")).toBeGreaterThan(sumSport(bikeFocus, "run"));
    expect(sumSport(bikeFocus, "bike")).toBeGreaterThan(sumSport(runFocus, "bike"));
    expect(sumSport(swimFocus, "swim")).toBeGreaterThan(sumSport(bikeFocus, "swim"));
    expect(runFocus.sessions.some((s) => s.purposeCategory === "brick")).toBe(true);
  });

  it("calibrates starting load from recent 4-week history and supports free duration weeks", () => {
    const calibrated = generateLocalTrainingPlan(
      {
        raceName: "Bloc fondation 8 semaines",
        disciplineMode: "run_trail",
        sport: "run",
        goalDate: "2026-12-01",
        durationWeeks: 8,
        maxHoursPerWeek: 10,
        runSessions: 4,
        strengthSessions: 1,
        useHistoryCalibration: true,
        isFlexible: true,
      },
      PHYS,
      "2026-07-06",
      {
        currentCtl: 42,
        currentAtl: 40,
        recentWeeklyHours: 5.5,
        recentWeeklyTss: 290,
        workoutsLast28d: 14,
      }
    );

    expect(calibrated.metadata.totalWeeks).toBe(8);
    expect(calibrated.metadata.weeklyMetrics).toHaveLength(8);
    expect(calibrated.metadata.calibrationSummary).toContain("5.5 h/sem");
    // Week 1 must start gently below the 10h ceiling
    expect(calibrated.metadata.weeklyMetrics[0].totalHours).toBeLessThan(8.5);
  });
});
