import { describe, expect, it } from "vitest";
import type { WeeklyTargetRow, WorkoutRow } from "@/db/schema";
import { getAllCatalogRaces, searchLocalRaceCatalog } from "@/lib/race/race-catalog";
import { computeWeeklyMatchSuggestions } from "@/lib/calendar/weekly-matching";

function makeTarget(overrides: Partial<WeeklyTargetRow> = {}): WeeklyTargetRow {
  return {
    id: "t1",
    weekStart: "2026-05-04",
    planId: null,
    planWorkoutId: null,
    sport: "run",
    title: "Sortie longue EF",
    notes: null,
    plannedDurationSec: 5400, // 90 min
    plannedDistanceM: null,
    plannedTss: 85,
    structureJson: null,
    status: "pending",
    matchedWorkoutId: null,
    dismissedWorkoutIdsJson: null,
    createdAt: "2026-05-04T08:00:00Z",
    updatedAt: "2026-05-04T08:00:00Z",
    ...overrides,
  };
}

function makeWorkout(overrides: Partial<WorkoutRow> = {}): WorkoutRow {
  return {
    id: "w1",
    date: "2026-05-06",
    startedAt: null,
    sport: "run",
    status: "completed",
    title: "Sortie matinale Strava",
    notes: null,
    plannedDurationSec: null,
    plannedDistanceM: null,
    plannedElevationM: null,
    plannedTss: null,
    structureJson: null,
    durationSec: 5280, // 88 min
    movingDurationSec: 5220,
    distanceM: 16200,
    elevationGainM: 120,
    avgHr: 145,
    maxHr: 168,
    avgPowerW: null,
    normalizedPowerW: null,
    workKj: null,
    avgPaceSecKm: 322,
    ngpSecKm: null,
    avgCadence: 174,
    tss: 82,
    intensityFactor: 0.78,
    trimp: 110,
    rpe: null,
    srpe: null,
    caloriesKcal: 1050,
    strengthSetsJson: null,
    analyticsVersion: 0,
    analyticsJson: null,
    source: "strava",
    externalId: "strava-123",
    fileHash: null,
    createdAt: "2026-05-06T09:00:00Z",
    updatedAt: "2026-05-06T09:00:00Z",
    ...overrides,
  };
}

describe("race catalog search", () => {
  it("rolls catalog dates forward so every race is >= refToday", () => {
    const refToday = "2026-06-15";
    const all = getAllCatalogRaces(refToday);
    expect(all.length).toBeGreaterThanOrEqual(30);
    for (const r of all) {
      expect(r.date >= refToday).toBe(true);
    }
  });

  it("matches accents insensitively and filters by category", () => {
    const res = searchLocalRaceCatalog({
      query: "saintelyon",
      category: "trail",
      refToday: "2026-06-15",
    });
    expect(res.length).toBeGreaterThan(0);
    expect(res[0].name.toLowerCase()).toContain("saint");
    expect(res.every((r) => r.category === "trail")).toBe(true);
  });
});

describe("weekly flexible target matching", () => {
  it("suggests 1-to-1 best match by sport and duration proximity", () => {
    const tLong = makeTarget({ id: "t-long", title: "Sortie longue", plannedDurationSec: 5400 });
    const tShort = makeTarget({ id: "t-short", title: "Footing 45m", plannedDurationSec: 2700 });
    const tBike = makeTarget({ id: "t-bike", sport: "bike", title: "Vélo Z1", plannedDurationSec: 7200 });

    const wLong = makeWorkout({ id: "w-long", durationSec: 5500, movingDurationSec: 5500 });
    const wShort = makeWorkout({ id: "w-short", durationSec: 2650, movingDurationSec: 2650 });

    const suggestions = computeWeeklyMatchSuggestions(
      [tLong, tShort, tBike],
      [wLong, wShort]
    );

    expect(suggestions).toHaveLength(2);
    expect(suggestions.find((s) => s.targetId === "t-long")?.workoutId).toBe("w-long");
    expect(suggestions.find((s) => s.targetId === "t-short")?.workoutId).toBe("w-short");
  });

  it("respects dismissed workout ids and ignores already-linked or planned workouts", () => {
    const t1 = makeTarget({
      id: "t1",
      dismissedWorkoutIdsJson: JSON.stringify(["w1"]),
    });
    const t2 = makeTarget({
      id: "t2",
      status: "completed",
      matchedWorkoutId: "w2",
    });

    const w1 = makeWorkout({ id: "w1" });
    const w2 = makeWorkout({ id: "w2" });
    const wPlanned = makeWorkout({ id: "w3", status: "planned" });

    const suggestions = computeWeeklyMatchSuggestions([t1, t2], [w1, w2, wPlanned]);
    expect(suggestions).toHaveLength(0);
  });
});
