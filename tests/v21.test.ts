import { describe, expect, it } from "vitest";
import { Decoder, Stream } from "@garmin/fitsdk";
import { encodeWorkoutToFit } from "@/lib/import/fit-workout-encoder";
import { buildGpxRacePlan } from "@/lib/race/gpx-race-planner";
import {
  computeThresholdSuggestions,
  detectInterferenceConflicts,
  extractPersonalRecords,
} from "@/lib/physiology/records";
import { extractSuggestedWorkout } from "@/lib/ai/coach-context";
import { profileToThresholds } from "@/lib/physiology/zones";
import type { AthleteProfileRow, WorkoutRow } from "@/db/schema";

const profile: AthleteProfileRow = {
  id: 1,
  birthDate: "1992-05-10",
  sex: "M",
  heightCm: 178,
  weightKg: 70,
  runLt1Hr: 148,
  runLt2Hr: 172,
  runLt1PaceSec: 300,
  runLt2PaceSec: 245,
  vdot: 50,
  bikeLt1Hr: 140,
  bikeLt2Hr: 165,
  bikeLt1Watts: 200,
  bikeLt2Watts: 260,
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

function makeWorkout(overrides: Partial<WorkoutRow>): WorkoutRow {
  return {
    id: `w-${Math.random()}`,
    date: "2026-06-10",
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
    elevationGainM: 50,
    avgHr: 155,
    maxHr: 175,
    avgPowerW: null,
    normalizedPowerW: null,
    workKj: null,
    avgPaceSecKm: 240,
    ngpSecKm: null,
    avgCadence: null,
    tss: 80,
    intensityFactor: 0.92,
    trimp: 95,
    rpe: 7,
    srpe: 420,
    caloriesKcal: 700,
    strengthSetsJson: null,
    analyticsVersion: 2,
    analyticsJson: JSON.stringify({
      version: 2,
      zoneSec: { z1: 1800, z2: 900, z3: 900 },
      zoneSource: "hr",
      decouplingPct: 3.1,
      efficiencyFactor: 1.5,
      mechanicalTonnageKg: 0,
      heavyStrengthSets: 0,
      neuromuscularMin: 15,
    }),
    source: "manual",
    externalId: null,
    fileHash: null,
    createdAt: "2026-06-10T08:00:00Z",
    updatedAt: "2026-06-10T08:00:00Z",
    ...overrides,
  };
}

const SAMPLE_RACE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1">
  <trk><name>10km Vallonné</name><trkseg>
    <trkpt lat="48.8500" lon="2.3500"><ele>40</ele></trkpt>
    <trkpt lat="48.8600" lon="2.3500"><ele>65</ele></trkpt>
    <trkpt lat="48.8700" lon="2.3500"><ele>95</ele></trkpt>
    <trkpt lat="48.8800" lon="2.3500"><ele>70</ele></trkpt>
    <trkpt lat="48.8900" lon="2.3500"><ele>50</ele></trkpt>
  </trkseg></trk>
</gpx>`;

describe("DataSport V2.1 Modules", () => {
  it("encodes structured WorkoutStep[] into a valid binary FIT file readable by @garmin/fitsdk", () => {
    const workout = makeWorkout({ title: "4x4min Z3", sport: "run" });
    const bytes = encodeWorkoutToFit({
      workout,
      steps: [
        { type: "warmup", durationSec: 900, targetZone: "Z1" },
        {
          type: "repeat",
          repeats: 4,
          steps: [
            { type: "active", durationSec: 240, targetZone: "Z3" },
            { type: "recovery", durationSec: 120, targetZone: "Z1" },
          ],
        },
      ],
      thresholds: profileToThresholds(profile),
    });

    expect(bytes.byteLength).toBeGreaterThan(100);
    const decoder = new Decoder(Stream.fromByteArray(Array.from(bytes)));
    expect(decoder.isFIT()).toBe(true);
    expect(decoder.checkIntegrity()).toBe(true);
  });

  it("builds a GPX race plan with elevation splits, pacing strategy, and fueling schedule", () => {
    const runPlan = buildGpxRacePlan({
      gpxXml: SAMPLE_RACE_GPX,
      sport: "run",
      targetTier: "realistic",
      pacingStrategy: "negative_split",
      carbsGPerHour: 60,
      hydrationMlPerHour: 600,
      profile,
    });
    expect(runPlan.distanceM).toBeGreaterThan(4000);
    expect(runPlan.elevationGainM).toBeGreaterThan(40);
    expect(runPlan.splits.length).toBeGreaterThanOrEqual(4);
    expect(runPlan.nutritionPlan.totalCarbsG).toBeGreaterThan(0);

    const bikePlan = buildGpxRacePlan({
      gpxXml: SAMPLE_RACE_GPX,
      sport: "bike",
      targetTier: "ambitious",
      pacingStrategy: "even_effort",
      carbsGPerHour: 80,
      hydrationMlPerHour: 700,
      profile,
    });
    expect(bikePlan.splits[0]?.targetPowerW).toBeGreaterThan(200);
  });

  it("extracts PRs, suggests FTP/VDOT upgrades, and detects ±1d endurance/strength conflicts", () => {
    const fastRun = makeWorkout({
      date: "2026-06-10",
      sport: "run",
      title: "10km Course",
      distanceM: 10000,
      durationSec: 2250, // 37:30 -> VDOT ~56
      avgPaceSecKm: 225,
    });
    const strongBike = makeWorkout({
      date: "2026-06-14",
      sport: "bike",
      title: "Test 20 min FTP",
      durationSec: 1500,
      normalizedPowerW: 300, // 0.95 * 300 = 285 > 260
      avgPowerW: 295,
    });
    const heavyLegs = makeWorkout({
      date: "2026-06-11", // 1 day after intense run
      sport: "strength",
      title: "Muscu Jambes lourd",
      rpe: 8,
    });

    const records = extractPersonalRecords([fastRun, strongBike, heavyLegs]);
    expect(records.length).toBeGreaterThanOrEqual(2);

    const suggestions = computeThresholdSuggestions([fastRun, strongBike], profile);
    expect(suggestions.some((s) => s.metric === "FTP")).toBe(true);
    expect(suggestions.some((s) => s.metric === "VDOT / LT2 Course")).toBe(true);

    const conflicts = detectInterferenceConflicts([fastRun, heavyLegs]);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0]?.gapDays).toBe(1);
  });

  it("extracts and validates a datasport-workout JSON block from Gemini Coach reply", () => {
    const reply = `Voici ta séance clé de demain :\n\n\`\`\`datasport-workout\n{"date":"2026-06-16","sport":"bike","title":"Sweet Spot 2x20m","structure":[{"type":"warmup","durationSec":600,"targetZone":"Z1"},{"type":"repeat","repeats":2,"steps":[{"type":"active","durationSec":1200,"targetZone":"Z2"},{"type":"recovery","durationSec":300,"targetZone":"Z1"}]}]}\n\`\`\``;
    const out = extractSuggestedWorkout(reply);
    expect(out.workout?.title).toBe("Sweet Spot 2x20m");
    expect(out.cleanText).not.toContain("datasport-workout");
  });
});
