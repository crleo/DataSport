import type {
  AthleteProfileRow,
  DailyMetActivityRow,
  NutritionEntryRow,
  WorkoutRow,
} from "@/db/schema";
import { completedYears } from "@/lib/date";
import { dejConstantsOverrideSchema, type DejConstantsOverride } from "@/lib/schemas/settings";
import type {
  SportStepsSource,
  StrengthSet,
  WorkoutAnalyticsData,
  WorkoutEnergyData,
  WorkoutStreamsData,
} from "@/lib/schemas/workout";
import { roundTo } from "@/lib/utils";
import {
  computeBikeInternalEnergy,
  computeRunBiomechanicalEnergy,
  computeRunSportSteps,
} from "./energy-models";

export interface DejConstants {
  stepKcalPerKgKm: number;
  tefProtein: number;
  tefCarbsMeal: number;
  tefCarbsEffort: number;
  tefFat: number;
  tefFixedTau: number;
  margariaNetKcalPerKgKm: number;
  runStepsPerKm: number;
  walkStepsPerMin: number;
  bikeMassKg: number;
  bikeCrr: number;
  bikeCdA: number;
}

export const DEFAULT_DEJ_CONSTANTS: DejConstants = {
  stepKcalPerKgKm: 0.5,
  tefProtein: 0.25,
  tefCarbsMeal: 0.075,
  tefCarbsEffort: 0.035,
  tefFat: 0.025,
  tefFixedTau: 0.0848,
  margariaNetKcalPerKgKm: 0.9,
  runStepsPerKm: 1050,
  walkStepsPerMin: 110,
  bikeMassKg: 9.0,
  bikeCrr: 0.0045,
  bikeCdA: 0.34,
};

export function resolveDejConstants(rawJson: string | null | undefined): DejConstants {
  if (!rawJson) return DEFAULT_DEJ_CONSTANTS;
  try {
    const parsed = dejConstantsOverrideSchema.safeParse(JSON.parse(rawJson));
    if (!parsed.success) return DEFAULT_DEJ_CONSTANTS;
    const o: DejConstantsOverride = parsed.data;
    return {
      stepKcalPerKgKm: o.stepKcalPerKgKm ?? DEFAULT_DEJ_CONSTANTS.stepKcalPerKgKm,
      tefProtein: o.tefProtein ?? DEFAULT_DEJ_CONSTANTS.tefProtein,
      tefCarbsMeal: o.tefCarbsMeal ?? DEFAULT_DEJ_CONSTANTS.tefCarbsMeal,
      tefCarbsEffort: o.tefCarbsEffort ?? DEFAULT_DEJ_CONSTANTS.tefCarbsEffort,
      tefFat: o.tefFat ?? DEFAULT_DEJ_CONSTANTS.tefFat,
      tefFixedTau: o.tefFixedTau ?? DEFAULT_DEJ_CONSTANTS.tefFixedTau,
      margariaNetKcalPerKgKm:
        o.margariaNetKcalPerKgKm ?? DEFAULT_DEJ_CONSTANTS.margariaNetKcalPerKgKm,
      runStepsPerKm: o.runStepsPerKm ?? DEFAULT_DEJ_CONSTANTS.runStepsPerKm,
      walkStepsPerMin: o.walkStepsPerMin ?? DEFAULT_DEJ_CONSTANTS.walkStepsPerMin,
      bikeMassKg: o.bikeMassKg ?? DEFAULT_DEJ_CONSTANTS.bikeMassKg,
      bikeCrr: o.bikeCrr ?? DEFAULT_DEJ_CONSTANTS.bikeCrr,
      bikeCdA: o.bikeCdA ?? DEFAULT_DEJ_CONSTANTS.bikeCdA,
    };
  } catch {
    return DEFAULT_DEJ_CONSTANTS;
  }
}

/** Black et al. (1996) Basal Metabolic Rate in kcal/day using exact completed years. */
export function computeBmrBlack1996(params: {
  weightKg: number;
  heightCm: number;
  ageYears: number;
  sex: "M" | "F";
}): number {
  const { weightKg, heightCm, ageYears, sex } = params;
  const coeff = sex === "F" ? 0.963 : 1.083;
  const heightM = heightCm / 100;
  const safeAge = Math.max(10, ageYears);
  const bmrMj = coeff * weightKg ** 0.48 * heightM ** 0.5 * safeAge ** -0.13;
  return bmrMj * 239.005736;
}

/** Keytel et al. (2005) gross energy expenditure in kcal/min from HR. */
export function computeKeytelGrossKcalMin(params: {
  avgHr: number;
  weightKg: number;
  ageYears: number;
  sex: "M" | "F";
}): number {
  const { avgHr, weightKg, ageYears, sex } = params;
  const kjPerMin =
    sex === "F"
      ? -20.4022 + 0.4472 * avgHr - 0.1263 * weightKg + 0.074 * ageYears
      : -55.0969 + 0.6309 * avgHr + 0.1988 * weightKg + 0.2017 * ageYears;
  return Math.max(0, kjPerMin / 4.184);
}

export interface WorkoutEnergyBreakdown {
  workoutId: string;
  title: string;
  sport: WorkoutRow["sport"];
  status: WorkoutRow["status"];
  durationMin: number;
  method: string;
  grossKcal: number;
  bmrDeductedKcal: number;
  netKcal: number;
  estimatedSteps: number;
  estimatedStepsSource?: SportStepsSource | null;
  estimatedStepsDetail?: string | null;
  missingPower?: boolean;
}

function inferStrengthMet(workout: WorkoutRow): { met: number; epocFactor: number; label: string } {
  let isLower = /jambe|squat|leg|bas|fente|deadlift|soulev/i.test(workout.title);
  let isIntense = (workout.rpe ?? 0) >= 7 || /lourd|force|intense|hiit|puiss/i.test(workout.title);

  if (workout.strengthSetsJson) {
    try {
      const sets = JSON.parse(workout.strengthSetsJson) as StrengthSet[];
      if (sets.some((s) => s.region === "lower" || s.region === "full")) isLower = true;
      if (sets.some((s) => s.loadKg > 0 && s.reps <= 8)) isIntense = true;
    } catch {
      // ignore malformed
    }
  }

  if (isLower && isIntense) {
    return { met: 6.0, epocFactor: 1.05, label: "Muscu Bas Intense (6.0 MET +5% EPOC)" };
  }
  if (isLower) return { met: 5.0, epocFactor: 1.0, label: "Muscu Bas Modérée (5.0 MET)" };
  if (isIntense) return { met: 4.8, epocFactor: 1.0, label: "Muscu Haut Intense (4.8 MET)" };
  return { met: 3.5, epocFactor: 1.0, label: "Muscu Haut Modérée (3.5 MET)" };
}

function parseCachedEnergy(rawJson: string | null | undefined): WorkoutEnergyData | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as WorkoutAnalyticsData;
    return parsed?.energy ?? null;
  } catch {
    return null;
  }
}

/** Computes NET energy expenditure (Gross - BMR_h * duration_h) for a single workout. */
export function computeWorkoutNetEnergy(params: {
  workout: WorkoutRow;
  weightKg: number;
  ageYears: number;
  sex: "M" | "F";
  bmrPerHour: number;
  cyclingEfficiency: number;
  ftpWatts: number;
  constants: DejConstants;
  streams?: WorkoutStreamsData | null;
}): WorkoutEnergyBreakdown | null {
  const {
    workout,
    weightKg,
    ageYears,
    sex,
    bmrPerHour,
    cyclingEfficiency,
    ftpWatts,
    constants,
    streams,
  } = params;
  if (workout.status === "skipped") return null;

  const isCompleted = workout.status === "completed";
  const durationSec = isCompleted
    ? (workout.durationSec ?? workout.plannedDurationSec ?? 0)
    : (workout.plannedDurationSec ?? 0);
  if (durationSec <= 0) return null;

  const durationMin = durationSec / 60;
  const hours = durationSec / 3600;
  const bmrDeducted = bmrPerHour * hours;
  const distanceM = isCompleted
    ? (workout.distanceM ?? workout.plannedDistanceM)
    : workout.plannedDistanceM;
  const elevationGainM = isCompleted
    ? (workout.elevationGainM ?? workout.plannedElevationM)
    : workout.plannedElevationM;
  const cachedEnergy = !streams ? parseCachedEnergy(workout.analyticsJson) : null;

  let grossKcal = 0;
  let netKcal = 0;
  let method = "";
  let estimatedSteps = 0;
  let estimatedStepsSource: SportStepsSource | null = null;
  let estimatedStepsDetail: string | null = null;
  let missingPower = false;

  if (workout.sport === "run") {
    const stepsRes = computeRunSportSteps({
      durationSec,
      movingDurationSec: isCompleted ? workout.movingDurationSec : null,
      distanceM,
      avgCadence: isCompleted ? workout.avgCadence : null,
      streams,
      runStepsPerKm: constants.runStepsPerKm,
      cachedSteps: cachedEnergy?.sportSteps,
      cachedSource: cachedEnergy?.sportStepsSource,
      isCompleted,
    });
    estimatedSteps = stepsRes.steps;
    estimatedStepsSource = stepsRes.source;
    estimatedStepsDetail = stepsRes.detail;

    if (
      isCompleted &&
      !streams &&
      cachedEnergy?.source === "run_minetti_streams" &&
      cachedEnergy.equivalentFlatKm &&
      cachedEnergy.equivalentFlatKm > 0
    ) {
      // Reuse exact Minetti equivalent flat distance from streams, scaled to live weight & Margaria constant
      netKcal = constants.margariaNetKcalPerKgKm * weightKg * cachedEnergy.equivalentFlatKm;
      grossKcal = netKcal + bmrDeducted;
      method = cachedEnergy.method;
    } else {
      const bio = computeRunBiomechanicalEnergy({
        distanceM,
        elevationGainM,
        durationSec,
        weightKg,
        bmrPerHour,
        margariaNetKcalPerKgKm: constants.margariaNetKcalPerKgKm,
        streams,
      });

      if (bio) {
        netKcal = bio.netKcal;
        grossKcal = bio.grossKcal;
        method = bio.method;
      } else if (workout.avgHr && workout.avgHr > 80) {
        grossKcal =
          computeKeytelGrossKcalMin({
            avgHr: workout.avgHr,
            weightKg,
            ageYears,
            sex,
          }) * durationMin;
        netKcal = Math.max(0, grossKcal - bmrDeducted);
        method = "Course Keytel FC NET (sans distance)";
      } else {
        grossKcal = 9.0 * weightKg * hours;
        netKcal = Math.max(0, grossKcal - bmrDeducted);
        method = "Course MET 9.0 NET";
      }
    }
  } else if (workout.sport === "bike") {
    const hasMeasuredPower = Boolean(
      (workout.workKj && workout.workKj > 0) ||
        (workout.avgPowerW && workout.avgPowerW > 0)
    );

    if (
      !hasMeasuredPower &&
      isCompleted &&
      !streams &&
      cachedEnergy?.source === "cycling_physics_streams" &&
      cachedEnergy.estimatedWorkKj &&
      cachedEnergy.estimatedWorkKj > 0
    ) {
      grossKcal = cachedEnergy.estimatedWorkKj / (4.1855 * cyclingEfficiency);
      netKcal = Math.max(0, grossKcal - bmrDeducted);
      method = cachedEnergy.method;
    } else {
      const bike = computeBikeInternalEnergy({
        durationSec,
        movingDurationSec: workout.movingDurationSec,
        distanceM,
        elevationGainM,
        workKj: workout.workKj,
        avgPowerW: workout.avgPowerW,
        weightKg,
        bikeMassKg: constants.bikeMassKg,
        bikeCrr: constants.bikeCrr,
        bikeCdA: constants.bikeCdA,
        cyclingEfficiency,
        bmrPerHour,
        streams,
      });

      if (bike) {
        grossKcal = bike.grossKcal;
        netKcal = bike.netKcal;
        method = bike.method;
      } else if (!isCompleted && ftpWatts > 0) {
        const estWorkKj = (ftpWatts * 0.68 * durationSec) / 1000;
        grossKcal = estWorkKj / (4.1855 * cyclingEfficiency);
        netKcal = Math.max(0, grossKcal - bmrDeducted);
        method = `Vélo Planifié (68% FTP ≈ ${Math.round(ftpWatts * 0.68)} W)`;
      } else if (workout.avgHr && workout.avgHr > 80) {
        grossKcal =
          computeKeytelGrossKcalMin({
            avgHr: workout.avgHr,
            weightKg,
            ageYears,
            sex,
          }) * durationMin;
        netKcal = Math.max(0, grossKcal - bmrDeducted);
        method = "Vélo Keytel FC NET (sans puissance/GPS)";
      } else {
        grossKcal = 0;
        netKcal = 0;
        missingPower = true;
        method = "Vélo : puissance ou distance requise (0 kcal)";
      }
    }
  } else if (workout.sport === "strength") {
    const inf = inferStrengthMet(workout);
    grossKcal = inf.met * weightKg * hours * inf.epocFactor;
    netKcal = Math.max(0, grossKcal - bmrDeducted);
    method = inf.label;
  } else if (workout.sport === "swim") {
    grossKcal = 7.0 * weightKg * hours;
    netKcal = Math.max(0, grossKcal - bmrDeducted);
    method = "Natation 7.0 MET NET";
  } else if (workout.sport === "mobility") {
    grossKcal = 2.5 * weightKg * hours;
    netKcal = Math.max(0, grossKcal - bmrDeducted);
    method = "Mobilité 2.5 MET NET";
  } else {
    grossKcal = 4.5 * weightKg * hours;
    netKcal = Math.max(0, grossKcal - bmrDeducted);
    method = "Autre 4.5 MET NET";
  }

  return {
    workoutId: workout.id,
    title: workout.title,
    sport: workout.sport,
    status: workout.status,
    durationMin: roundTo(durationMin, 1),
    method,
    grossKcal: roundTo(grossKcal, 2),
    bmrDeductedKcal: roundTo(bmrDeducted, 2),
    netKcal: roundTo(netKcal, 2),
    estimatedSteps,
    estimatedStepsSource,
    estimatedStepsDetail,
    missingPower,
  };
}

/**
 * Computes full internal WorkoutEnergyData (stored in analyticsJson.energy & caloriesKcal)
 * at import time or during historical recomputation.
 */
export function computeInternalWorkoutEnergy(params: {
  sport: WorkoutRow["sport"];
  date: string;
  title: string;
  durationSec: number;
  movingDurationSec?: number | null;
  distanceM?: number | null;
  elevationGainM?: number | null;
  avgHr?: number | null;
  avgPowerW?: number | null;
  workKj?: number | null;
  avgCadence?: number | null;
  fitTotalStrides?: number | null;
  preservedFitSteps?: number | null;
  rpe?: number | null;
  strengthSetsJson?: string | null;
  streams?: WorkoutStreamsData | null;
  profile: AthleteProfileRow;
  weightKgOverride?: number | null;
}): WorkoutEnergyData | null {
  const { profile, streams } = params;
  if (params.durationSec <= 0) return null;

  const weightKg = params.weightKgOverride ?? profile.weightKg;
  const ageYears = completedYears(profile.birthDate, params.date);
  const bmrPerHour =
    computeBmrBlack1996({
      weightKg,
      heightCm: profile.heightCm,
      ageYears,
      sex: profile.sex,
    }) / 24;
  const constants = resolveDejConstants(profile.dejConstantsJson);

  const runSteps =
    params.sport === "run"
      ? params.preservedFitSteps != null && params.preservedFitSteps > 0
        ? {
            steps: Math.round(params.preservedFitSteps),
            source: "fit_strides" as const,
          }
        : computeRunSportSteps({
            durationSec: params.durationSec,
            movingDurationSec: params.movingDurationSec,
            distanceM: params.distanceM,
            avgCadence: params.avgCadence,
            fitTotalStrides: params.fitTotalStrides,
            streams,
            runStepsPerKm: constants.runStepsPerKm,
            isCompleted: true,
          })
      : null;

  if (params.sport === "run") {
    const bio = computeRunBiomechanicalEnergy({
      distanceM: params.distanceM,
      elevationGainM: params.elevationGainM,
      durationSec: params.durationSec,
      weightKg,
      bmrPerHour,
      margariaNetKcalPerKgKm: constants.margariaNetKcalPerKgKm,
      streams,
    });
    if (bio) {
      return {
        ...bio,
        ...(runSteps ? { sportSteps: runSteps.steps, sportStepsSource: runSteps.source } : {}),
      };
    }
  }

  if (params.sport === "bike") {
    const bike = computeBikeInternalEnergy({
      durationSec: params.durationSec,
      movingDurationSec: params.movingDurationSec,
      distanceM: params.distanceM,
      elevationGainM: params.elevationGainM,
      workKj: params.workKj,
      avgPowerW: params.avgPowerW,
      weightKg,
      bikeMassKg: constants.bikeMassKg,
      bikeCrr: constants.bikeCrr,
      bikeCdA: constants.bikeCdA,
      cyclingEfficiency: profile.cyclingEfficiency,
      bmrPerHour,
      streams,
    });
    if (bike) return bike;
  }

  // Fallback for other sports or run/bike without distance/power
  const pseudoWorkout = {
    id: "calc",
    date: params.date,
    sport: params.sport,
    status: "completed" as const,
    title: params.title,
    durationSec: params.durationSec,
    movingDurationSec: params.movingDurationSec ?? null,
    distanceM: params.distanceM ?? null,
    elevationGainM: params.elevationGainM ?? null,
    avgHr: params.avgHr ?? null,
    avgPowerW: params.avgPowerW ?? null,
    workKj: params.workKj ?? null,
    avgCadence: params.avgCadence ?? null,
    rpe: params.rpe ?? null,
    strengthSetsJson: params.strengthSetsJson ?? null,
    plannedDurationSec: null,
    plannedDistanceM: null,
    plannedElevationM: null,
    analyticsJson: null,
  } as WorkoutRow;

  const fallback = computeWorkoutNetEnergy({
    workout: pseudoWorkout,
    weightKg,
    ageYears,
    sex: profile.sex,
    bmrPerHour,
    cyclingEfficiency: profile.cyclingEfficiency,
    ftpWatts: profile.bikeLt2Watts,
    constants,
    streams,
  });
  if (!fallback || fallback.missingPower) return null;

  return {
    netKcal: fallback.netKcal,
    grossKcal: fallback.grossKcal,
    bmrDeductedKcal: fallback.bmrDeductedKcal,
    method: fallback.method,
    source: fallback.method.includes("Keytel") ? "keytel_hr" : "met",
    referenceWeightKg: weightKg,
    ...(runSteps ? { sportSteps: runSteps.steps, sportStepsSource: runSteps.source } : {}),
  };
}

export interface DailyDejResult {
  date: string;
  weightKg: number;
  ageYears: number;
  bmrKcal: number;
  postureKcal: number;
  rawSteps: number;
  deductedSportSteps: number;
  netSteps: number;
  stepsNetKcal: number;
  sportNetKcal: number;
  metActivitiesNetKcal: number;
  subtotalBeforeTef: number;
  tefMode: "fixed_point" | "real_intake";
  tefKcal: number;
  dejKcal: number;
  kcalOffset: number;
  targetKcal: number;
  targetMacros: { proteinG: number; carbsG: number; fatG: number };
  intake: {
    totalKcal: number;
    proteinG: number;
    carbsMealG: number;
    carbsEffortG: number;
    fatG: number;
    directKcal: number;
  };
  balanceKcal: number; // intake.totalKcal - dejKcal
  workoutsBreakdown: WorkoutEnergyBreakdown[];
  metBreakdown: Array<{
    id: string;
    label: string;
    met: number;
    durationMin: number;
    grossKcal: number;
    netKcal: number;
    estimatedSteps: number;
  }>;
}

export function computeDailyDej(params: {
  date: string;
  profile: AthleteProfileRow;
  weightKg: number;
  rawSteps: number;
  workouts: WorkoutRow[];
  metActivities: DailyMetActivityRow[];
  entries: NutritionEntryRow[];
  overrides?: {
    tefMode?: "fixed_point" | "real_intake" | null;
    kcalOffset?: number | null;
    autoDeductSportSteps?: boolean | null;
  };
}): DailyDejResult {
  const { date, profile, weightKg, rawSteps, workouts, metActivities, entries, overrides } =
    params;

  const constants = resolveDejConstants(profile.dejConstantsJson);
  const ageYears = completedYears(profile.birthDate, date);
  const bmrKcal = computeBmrBlack1996({
    weightKg,
    heightCm: profile.heightCm,
    ageYears,
    sex: profile.sex,
  });
  const bmrPerHour = bmrKcal / 24;
  const postureKcal = bmrKcal * profile.postureFactor;

  // Synchronized workouts: completed have priority; planned included for forecasting
  const workoutsBreakdown: WorkoutEnergyBreakdown[] = [];
  let sportNetKcal = 0;
  let sportSteps = 0;
  for (const w of workouts) {
    const b = computeWorkoutNetEnergy({
      workout: w,
      weightKg,
      ageYears,
      sex: profile.sex,
      bmrPerHour,
      cyclingEfficiency: profile.cyclingEfficiency,
      ftpWatts: profile.bikeLt2Watts,
      constants,
    });
    if (b) {
      workoutsBreakdown.push(b);
      sportNetKcal += b.netKcal;
      sportSteps += b.estimatedSteps;
    }
  }

  // Extra MET activities (Compendium 2011 FR)
  let metActivitiesNetKcal = 0;
  let metSteps = 0;
  const metBreakdown = metActivities.map((act) => {
    const hours = act.durationMin / 60;
    const grossKcal = act.met * weightKg * hours;
    const netKcal = Math.max(0, grossKcal - bmrPerHour * hours);
    const estSteps = act.isAmbulatory
      ? Math.round(act.durationMin * constants.walkStepsPerMin)
      : 0;
    metActivitiesNetKcal += netKcal;
    metSteps += estSteps;
    return {
      id: act.id,
      label: act.label,
      met: act.met,
      durationMin: act.durationMin,
      grossKcal: roundTo(grossKcal, 2),
      netKcal: roundTo(netKcal, 2),
      estimatedSteps: estSteps,
    };
  });

  // Net steps (zero double-counting)
  const autoDeduct =
    overrides?.autoDeductSportSteps ?? profile.autoDeductSportSteps;
  const deductedSportSteps = autoDeduct ? sportSteps + metSteps : 0;
  const netSteps = Math.max(0, Math.max(0, rawSteps) - deductedSportSteps);
  const strideM = (profile.heightCm * 0.415) / 100;
  const stepsKm = (netSteps * strideM) / 1000;
  const stepsNetKcal = stepsKm * weightKg * constants.stepKcalPerKgKm;

  // Intake totals
  let proteinG = 0;
  let carbsMealG = 0;
  let carbsEffortG = 0;
  let fatG = 0;
  let directKcal = 0;
  for (const e of entries) {
    proteinG += e.proteinG;
    carbsMealG += e.carbsMealG;
    carbsEffortG += e.carbsEffortG;
    fatG += e.fatG;
    directKcal += e.directKcal;
  }
  const intakeTotalKcal =
    4 * proteinG + 4 * carbsMealG + 4 * carbsEffortG + 9 * fatG + directKcal;

  // Exact TEF (Mode A fixed-point or Mode B hybrid real intake)
  const subtotalBeforeTef =
    postureKcal + stepsNetKcal + sportNetKcal + metActivitiesNetKcal;
  const tefMode = overrides?.tefMode ?? profile.tefMode;

  let tefKcal: number;
  let dejKcal: number;
  if (tefMode === "fixed_point") {
    dejKcal = subtotalBeforeTef / (1 - constants.tefFixedTau);
    tefKcal = dejKcal - subtotalBeforeTef;
  } else {
    tefKcal =
      constants.tefProtein * (4 * proteinG) +
      constants.tefCarbsMeal * (4 * carbsMealG) +
      constants.tefCarbsEffort * (4 * carbsEffortG) +
      constants.tefFat * (9 * fatG) +
      constants.tefFixedTau * directKcal;
    dejKcal = subtotalBeforeTef + tefKcal;
  }

  const kcalOffset = overrides?.kcalOffset ?? profile.kcalOffset;
  const targetKcal = Math.max(1200, dejKcal + kcalOffset);
  const targetProteinG = weightKg * profile.targetProtGKg;
  const targetFatG = Math.max(
    weightKg * profile.minFatGKg,
    (targetKcal * profile.minFatDejPct) / 9
  );
  const remainingKcal = Math.max(
    0,
    targetKcal - targetProteinG * 4 - targetFatG * 9
  );
  const targetCarbsG = remainingKcal / 4;

  return {
    date,
    weightKg: roundTo(weightKg, 2),
    ageYears,
    bmrKcal: roundTo(bmrKcal, 2),
    postureKcal: roundTo(postureKcal, 2),
    rawSteps,
    deductedSportSteps,
    netSteps,
    stepsNetKcal: roundTo(stepsNetKcal, 2),
    sportNetKcal: roundTo(sportNetKcal, 2),
    metActivitiesNetKcal: roundTo(metActivitiesNetKcal, 2),
    subtotalBeforeTef: roundTo(subtotalBeforeTef, 2),
    tefMode,
    tefKcal: roundTo(tefKcal, 2),
    dejKcal: roundTo(dejKcal, 2),
    kcalOffset,
    targetKcal: roundTo(targetKcal, 2),
    targetMacros: {
      proteinG: roundTo(targetProteinG, 1),
      carbsG: roundTo(targetCarbsG, 1),
      fatG: roundTo(targetFatG, 1),
    },
    intake: {
      totalKcal: roundTo(intakeTotalKcal, 2),
      proteinG: roundTo(proteinG, 1),
      carbsMealG: roundTo(carbsMealG, 1),
      carbsEffortG: roundTo(carbsEffortG, 1),
      fatG: roundTo(fatG, 1),
      directKcal: roundTo(directKcal, 2),
    },
    balanceKcal: roundTo(intakeTotalKcal - dejKcal, 2),
    workoutsBreakdown,
    metBreakdown,
  };
}
