import type {
  AthleteProfileRow,
  DailyMetActivityRow,
  NutritionEntryRow,
  WorkoutRow,
} from "@/db/schema";
import { completedYears } from "@/lib/date";
import { dejConstantsOverrideSchema, type DejConstantsOverride } from "@/lib/schemas/settings";
import type { StrengthSet } from "@/lib/schemas/workout";
import { roundTo } from "@/lib/utils";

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
  const distanceKm =
    ((isCompleted
      ? (workout.distanceM ?? workout.plannedDistanceM)
      : workout.plannedDistanceM) ?? 0) / 1000;

  let grossKcal = 0;
  let netKcal = 0;
  let method = "";
  let estimatedSteps = 0;
  let missingPower = false;

  if (workout.sport === "run") {
    estimatedSteps =
      distanceKm > 0
        ? Math.round(distanceKm * constants.runStepsPerKm)
        : Math.round(durationMin * 165);

    const hasDist = distanceKm > 0.1;
    const hasHr = Boolean(workout.avgHr && workout.avgHr > 80);

    const margariaNet = hasDist
      ? constants.margariaNetKcalPerKgKm * weightKg * distanceKm
      : null;
    const keytelGross = hasHr
      ? computeKeytelGrossKcalMin({
          avgHr: workout.avgHr!,
          weightKg,
          ageYears,
          sex,
        }) * durationMin
      : null;
    const keytelNet = keytelGross != null ? Math.max(0, keytelGross - bmrDeducted) : null;

    if (margariaNet != null && keytelNet != null) {
      netKcal = (margariaNet + keytelNet) / 2;
      grossKcal = netKcal + bmrDeducted;
      method = "Course Hybride NET (Margaria + Keytel)/2";
    } else if (margariaNet != null) {
      netKcal = margariaNet;
      grossKcal = netKcal + bmrDeducted;
      method = "Course Margaria NET";
    } else if (keytelNet != null) {
      netKcal = keytelNet;
      grossKcal = keytelGross!;
      method = "Course Keytel FC NET";
    } else {
      grossKcal = 9.0 * weightKg * hours;
      netKcal = Math.max(0, grossKcal - bmrDeducted);
      method = "Course MET 9.0 NET";
    }
  } else if (workout.sport === "bike") {
    // Vélo STRICTEMENT par Puissance (zéro repli FC ni MET)
    const workKj =
      workout.workKj ??
      (workout.avgPowerW && workout.avgPowerW > 0
        ? (workout.avgPowerW * durationSec) / 1000
        : null);
    if (workKj && workKj > 0) {
      grossKcal = workKj / (4.1855 * cyclingEfficiency);
      netKcal = Math.max(0, grossKcal - bmrDeducted);
      method = `Vélo Puissance (${Math.round(workKj)} kJ, η=${cyclingEfficiency})`;
    } else if (!isCompleted && ftpWatts > 0) {
      // Séance vélo planifiée : estimation puissance par % FTP pour anticiper la DEJ
      const estWorkKj = (ftpWatts * 0.68 * durationSec) / 1000;
      grossKcal = estWorkKj / (4.1855 * cyclingEfficiency);
      netKcal = Math.max(0, grossKcal - bmrDeducted);
      method = `Vélo Planifié (68% FTP ≈ ${Math.round(ftpWatts * 0.68)} W)`;
    } else {
      grossKcal = 0;
      netKcal = 0;
      missingPower = true;
      method = "Vélo : puissance (W) requise (0 kcal)";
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
    missingPower,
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
