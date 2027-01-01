import { describe, expect, it } from "vitest";
import {
  computeBmrBlack1996,
  computeDailyDej,
  computeInternalWorkoutEnergy,
  DEFAULT_DEJ_CONSTANTS,
} from "@/lib/nutrition/dej-engine";
import { computeRunSportSteps } from "@/lib/nutrition/energy-models";
import { MET_CATEGORIES, MET_COMPENDIUM, searchMetCompendium } from "@/lib/nutrition/met-compendium";
import { computePeriWorkoutProtocol } from "@/lib/nutrition/peri-workout";
import { computeRedsRadar } from "@/lib/nutrition/reds-radar";
import type { AthleteProfileRow, DailyMetActivityRow, NutritionEntryRow, WorkoutRow } from "@/db/schema";

const profile: AthleteProfileRow = {
  id: 1,
  birthDate: "1992-06-15",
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

function makeWorkout(overrides: Partial<WorkoutRow>): WorkoutRow {
  return {
    id: "w1",
    date: "2026-06-14",
    startedAt: null,
    sport: "run",
    status: "completed",
    title: "EF 10 km",
    notes: null,
    plannedDurationSec: 3000,
    plannedDistanceM: 10000,
    plannedElevationM: null,
    plannedTss: 55,
    structureJson: null,
    durationSec: 3000,
    movingDurationSec: 3000,
    distanceM: 10000,
    elevationGainM: 0,
    avgHr: 145,
    maxHr: 160,
    avgPowerW: null,
    normalizedPowerW: null,
    workKj: null,
    avgPaceSecKm: 300,
    ngpSecKm: null,
    avgCadence: null,
    tss: 55,
    intensityFactor: 0.8,
    trimp: 75,
    rpe: 5,
    srpe: 250,
    caloriesKcal: null,
    strengthSetsJson: null,
    analyticsVersion: 2,
    analyticsJson: null,
    source: "manual",
    externalId: null,
    fileHash: null,
    createdAt: "2026-06-14T00:00:00Z",
    updatedAt: "2026-06-14T00:00:00Z",
    ...overrides,
  };
}

describe("DEJ v4.1 Engine — Zero Double-Counting (precision 0.01 kcal)", () => {
  it("computes Black et al. (1996) BMR with exact completed age (DATEDIF)", () => {
    // Born 1992-06-15: on 2026-06-14 age is 33; on 2026-06-15 age is 34
    const bmr33 = computeBmrBlack1996({ weightKg: 70, heightCm: 178, ageYears: 33, sex: "M" });
    const expected = 1.083 * 70 ** 0.48 * 1.78 ** 0.5 * 33 ** -0.13 * 239.005736;
    expect(Math.abs(bmr33 - expected)).toBeLessThan(0.01);

    const dayBefore = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 0,
      workouts: [],
      metActivities: [],
      entries: [],
    });
    const birthday = computeDailyDej({
      date: "2026-06-15",
      profile,
      weightKg: 70,
      rawSteps: 0,
      workouts: [],
      metActivities: [],
      entries: [],
    });
    expect(dayBefore.ageYears).toBe(33);
    expect(birthday.ageYears).toBe(34);
  });

  it("computes Mode A fixed-point TEF with exact S / (1 - tau) to 0.01 kcal", () => {
    const res = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 0,
      workouts: [],
      metActivities: [],
      entries: [],
    });
    const expectedDej = res.subtotalBeforeTef / (1 - DEFAULT_DEJ_CONSTANTS.tefFixedTau);
    expect(Math.abs(res.dejKcal - expectedDej)).toBeLessThan(0.01);
    expect(Math.abs(res.tefKcal - (res.dejKcal - res.subtotalBeforeTef))).toBeLessThan(0.01);
  });

  it("computes Mode B hybrid TEF (macros + directKcal at tau) to 0.01 kcal", () => {
    const entries: NutritionEntryRow[] = [
      {
        id: "e1",
        date: "2026-06-14",
        loggedAt: "2026-06-14T12:00:00Z",
        label: "Déjeuner",
        entryType: "macros",
        source: "manual",
        proteinG: 40,
        carbsMealG: 80,
        carbsEffortG: 0,
        fatG: 20,
        directKcal: 0,
        compositionNote: null,
      },
      {
        id: "e2",
        date: "2026-06-14",
        loggedAt: "2026-06-14T16:00:00Z",
        label: "Gel effort",
        entryType: "effort_carbs",
        source: "manual",
        proteinG: 0,
        carbsMealG: 0,
        carbsEffortG: 60,
        fatG: 0,
        directKcal: 0,
        compositionNote: null,
      },
      {
        id: "e3",
        date: "2026-06-14",
        loggedAt: "2026-06-14T20:00:00Z",
        label: "Restaurant estimation",
        entryType: "direct_kcal",
        source: "ai_photo",
        proteinG: 0,
        carbsMealG: 0,
        carbsEffortG: 0,
        fatG: 0,
        directKcal: 850,
        compositionNote: null,
      },
    ];

    const res = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 0,
      workouts: [],
      metActivities: [],
      entries,
      overrides: { tefMode: "real_intake" },
    });

    const expectedTef =
      0.25 * (4 * 40) +
      0.075 * (4 * 80) +
      0.035 * (4 * 60) +
      0.025 * (9 * 20) +
      DEFAULT_DEJ_CONSTANTS.tefFixedTau * 850;
    expect(Math.abs(res.tefKcal - expectedTef)).toBeLessThan(0.01);
    expect(Math.abs(res.dejKcal - (res.subtotalBeforeTef + expectedTef))).toBeLessThan(0.01);
  });

  it("auto-deducts running & ambulatory MET steps from rawSteps (zero double-counting)", () => {
    const run = makeWorkout({ sport: "run", distanceM: 10000, durationSec: 3000 });
    const hike: DailyMetActivityRow = {
      id: "m1",
      date: "2026-06-14",
      compendiumCode: "17009",
      label: "Randonnée",
      category: "Marche & Randonnée",
      met: 5.3,
      durationMin: 30,
      isAmbulatory: true,
    };

    const res = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 16000,
      workouts: [run],
      metActivities: [hike],
      entries: [],
    });

    // 10 km * 1050 + 30 min * 110 = 10500 + 3300 = 13800 deducted -> 2200 net steps
    expect(res.deductedSportSteps).toBe(13800);
    expect(res.netSteps).toBe(2200);
    expect(res.sportNetKcal).toBeGreaterThan(400);
  });

  it("computes cycling net energy via mechanical kJ / (4.1855 * eta) minus BMR_h", () => {
    const ride = makeWorkout({
      sport: "bike",
      durationSec: 3600,
      workKj: 720, // 200 W for 1h
      avgPowerW: 200,
      distanceM: 32000,
    });
    const res = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 0,
      workouts: [ride],
      metActivities: [],
      entries: [],
    });
    const bmrH = res.bmrKcal / 24;
    const expectedNet = 720 / (4.1855 * 0.23) - bmrH * 1;
    expect(Math.abs(res.sportNetKcal - expectedNet)).toBeLessThan(0.05);
  });

  it("applies +5% EPOC on intense lower-body strength training", () => {
    const legDay = makeWorkout({
      sport: "strength",
      title: "Muscu Jambes lourd",
      durationSec: 3600,
      rpe: 8,
    });
    const res = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 0,
      workouts: [legDay],
      metActivities: [],
      entries: [],
    });
    expect(res.workoutsBreakdown[0]?.method).toContain("+5% EPOC");
    const bmrH = res.bmrKcal / 24;
    const expectedNet = 6.0 * 70 * 1 * 1.05 - bmrH;
    expect(Math.abs(res.sportNetKcal - expectedNet)).toBeLessThan(0.05);
  });

  it("uses Martin physics model on bike rides without power meter and flags missingPower only when no power/distance/HR", () => {
    const ridePhysics = makeWorkout({
      sport: "bike",
      status: "completed",
      durationSec: 3600,
      distanceM: 30000,
      elevationGainM: 450,
      avgHr: 145,
      workKj: null,
      avgPowerW: null,
    });
    const resPhysics = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 0,
      workouts: [ridePhysics],
      metActivities: [],
      entries: [],
    });
    expect(resPhysics.sportNetKcal).toBeGreaterThan(450);
    expect(resPhysics.workoutsBreakdown[0]?.method).toContain("Physique Martin");

    const rideNoData = makeWorkout({
      sport: "bike",
      status: "completed",
      durationSec: 3600,
      distanceM: null,
      plannedDistanceM: null,
      avgHr: null,
      workKj: null,
      avgPowerW: null,
    });
    const resEmpty = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 0,
      workouts: [rideNoData],
      metActivities: [],
      entries: [],
    });
    expect(resEmpty.sportNetKcal).toBe(0);
    expect(resEmpty.workoutsBreakdown[0]?.missingPower).toBe(true);
  });

  it("excludes cycling from MET compendium (17 non-cycling categories) and computes RED-S radar", () => {
    expect(MET_CATEGORIES.length).toBe(17);
    expect(MET_CATEGORIES).not.toContain("Cyclisme");
    expect(searchMetCompendium("natation crawl").length).toBeGreaterThan(0);

    const peri = computePeriWorkoutProtocol([makeWorkout({ durationSec: 6000 })], 70);
    expect(peri.hasTraining).toBe(true);
    expect(peri.intraCarbsGPerHour).toBe(60);

    const lowDay = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 8000,
      workouts: [makeWorkout({ durationSec: 5400, distanceM: 18000 })],
      metActivities: [],
      entries: [
        {
          id: "low",
          date: "2026-06-14",
          loggedAt: "2026-06-14T12:00:00Z",
          label: "Faible apport",
          entryType: "direct_kcal",
          source: "manual",
          proteinG: 0,
          carbsMealG: 0,
          carbsEffortG: 0,
          fatG: 0,
          directKcal: 1800,
          compositionNote: null,
        },
      ],
    });
    const radar = computeRedsRadar({
      profile,
      elapsedDaysDej: [lowDay],
      recentWellness: [],
      tsb: -28,
      acwr: 1.45,
    });
    expect(radar.riskLevel).toBe("high");
    expect(radar.energyAvailabilityKcalKgFfm).toBeLessThan(30);
  });

  it("computes trail/run sport steps via 4-level cascade (FIT strides -> stream -> avgCadence*moving -> fallback)", () => {
    // Trail outing: 15 km, 2h00 elapsed (7200s), 1h40 moving (6000s = 100 min)
    // 40 min uphill walk @ 100 spm (4000 steps) + 20 min summit pause (0 steps) + 60 min run @ 170 spm (10200 steps)
    // Exact steps = 14,200 (vs naive 15 km * 1050 = 15,750)
    const t: number[] = [];
    const cadence: Array<number | null> = [];
    const speed: Array<number | null> = [];
    for (let sec = 0; sec <= 7200; sec += 5) {
      t.push(sec);
      if (sec <= 2400) {
        cadence.push(100); // uphill walk already in full spm
        speed.push(1.4);
      } else if (sec <= 3600) {
        cadence.push(null); // summit break (stopped)
        speed.push(0);
      } else {
        cadence.push(170); // trail running
        speed.push(3.2);
      }
    }

    // Level 1: valid FIT totalStrides * 2 (7150 * 2 = 14300, coherent with stream ~14200)
    const lvl1 = computeRunSportSteps({
      durationSec: 7200,
      movingDurationSec: 6000,
      distanceM: 15000,
      avgCadence: 142,
      fitTotalStrides: 7150,
      streams: { t, cadence, speed },
      runStepsPerKm: 1050,
    });
    expect(lvl1.source).toBe("fit_strides");
    expect(lvl1.steps).toBe(14300);

    // Anti-anomaly guard: corrupted FIT totalStrides (already in steps, so *2 = 28400 -> rejected -> Level 2 stream)
    const lvl1Anomalous = computeRunSportSteps({
      durationSec: 7200,
      movingDurationSec: 6000,
      distanceM: 15000,
      avgCadence: 142,
      fitTotalStrides: 14200,
      streams: { t, cadence, speed },
      runStepsPerKm: 1050,
    });
    expect(lvl1Anomalous.source).toBe("cadence_stream");
    expect(lvl1Anomalous.steps).toBeGreaterThanOrEqual(14100);
    expect(lvl1Anomalous.steps).toBeLessThanOrEqual(14300);

    // Level 2: single-leg raw stream (e.g. Strava) gives same integral
    const rawSingleLegCad = cadence.map((c) => (c != null ? c / 2 : null));
    const lvl2SingleLeg = computeRunSportSteps({
      durationSec: 7200,
      movingDurationSec: 6000,
      distanceM: 15000,
      avgCadence: 71,
      streams: { t, cadence: rawSingleLegCad, speed },
      runStepsPerKm: 1050,
    });
    expect(lvl2SingleLeg.source).toBe("cadence_stream");
    expect(lvl2SingleLeg.steps).toBeGreaterThanOrEqual(14100);
    expect(lvl2SingleLeg.steps).toBeLessThanOrEqual(14300);

    // Level 3: avgCadence (single-leg Strava 82 -> 164 spm) * movingDurationSec (6000s = 100 min) = 16400
    const lvl3 = computeRunSportSteps({
      durationSec: 7200,
      movingDurationSec: 6000,
      distanceM: 15000,
      avgCadence: 82,
      runStepsPerKm: 1050,
    });
    expect(lvl3.source).toBe("avg_cadence");
    expect(lvl3.steps).toBe(16400);

    // Sensor dropout guard: running at 3.0 m/s with cadence=null for 50% of time -> falls back to Level 3 avgCadence
    const dropoutCad = t.map((_, idx) => (idx % 2 === 0 ? 170 : null));
    const dropoutSpd = t.map(() => 3.0);
    const lvlDropout = computeRunSportSteps({
      durationSec: 7200,
      movingDurationSec: 6000,
      distanceM: 15000,
      avgCadence: 170,
      streams: { t, cadence: dropoutCad, speed: dropoutSpd },
      runStepsPerKm: 1050,
    });
    expect(lvlDropout.source).toBe("avg_cadence");
    expect(lvlDropout.steps).toBe(17000);

    // Level 4: planned workout without cadence -> distance fallback
    const lvl4 = computeRunSportSteps({
      durationSec: 3000,
      distanceM: 10000,
      avgCadence: null,
      runStepsPerKm: 1050,
      isCompleted: false,
    });
    expect(lvl4.source).toBe("distance_fallback");
    expect(lvl4.steps).toBe(10500);
  });

  it("reuses cached FIT/stream sportSteps in computeDailyDej and live avgCadence*movingDuration when uncached", () => {
    const trailCached = makeWorkout({
      id: "trail-cached",
      sport: "run",
      title: "Trail 18km D+1100",
      durationSec: 9000,
      movingDurationSec: 8100,
      distanceM: 18000,
      avgCadence: 154,
      analyticsJson: JSON.stringify({
        version: 7,
        energy: {
          netKcal: 1500,
          grossKcal: 1680,
          bmrDeductedKcal: 180,
          method: "Course Margaria-Minetti NET",
          source: "run_minetti_streams",
          sportSteps: 21450,
          sportStepsSource: "fit_strides",
        },
      }),
    });

    const resCached = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 26000,
      workouts: [trailCached],
      metActivities: [],
      entries: [],
    });
    expect(resCached.deductedSportSteps).toBe(21450);
    expect(resCached.netSteps).toBe(4550);
    expect(resCached.workoutsBreakdown[0]?.estimatedStepsSource).toBe("fit_strides");

    // Uncached existing workout with Strava single-leg avgCadence=81 (162 spm) and movingDurationSec=5400 (90 min)
    const trailUncached = makeWorkout({
      id: "trail-uncached",
      sport: "run",
      durationSec: 6300,
      movingDurationSec: 5400,
      distanceM: 12000,
      avgCadence: 81,
      analyticsJson: null,
    });
    const resUncached = computeDailyDej({
      date: "2026-06-14",
      profile,
      weightKg: 70,
      rawSteps: 20000,
      workouts: [trailUncached],
      metActivities: [],
      entries: [],
    });
    // 162 spm * 90 min = 14,580 steps (NOT 12 km * 1050 = 12,600 and NOT 162 * 105 min = 17,010)
    expect(resUncached.deductedSportSteps).toBe(14580);
    expect(resUncached.netSteps).toBe(5420);
    expect(resUncached.workoutsBreakdown[0]?.estimatedStepsSource).toBe("avg_cadence");

    // computeInternalWorkoutEnergy caches sportSteps & sportStepsSource
    const energy = computeInternalWorkoutEnergy({
      sport: "run",
      date: "2026-06-14",
      title: "Trail",
      durationSec: 6000,
      movingDurationSec: 5400,
      distanceM: 14000,
      elevationGainM: 800,
      avgCadence: 158,
      fitTotalStrides: 7100,
      profile,
    });
    expect(energy?.sportSteps).toBe(14200);
    expect(energy?.sportStepsSource).toBe("fit_strides");
  });
});
