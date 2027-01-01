import type {
  SportStepsSource,
  WorkoutEnergyData,
  WorkoutStreamsData,
} from "@/lib/schemas/workout";
import {
  normalizeRunCadenceSpm,
  normalizeRunCadenceStreamSpm,
} from "@/lib/physiology/biomechanics";
import { minettiGradeMultiplier } from "@/lib/physiology/metrics";
import { clamp, roundTo } from "@/lib/utils";

const GRAVITY = 9.80665;
const AIR_DENSITY = 1.225; // kg/m^3 at sea level
const DRIVETRAIN_EFFICIENCY = 0.97;
const KCAL_PER_KJ = 1 / 4.1855;
/** Equivalent flat distance multiplier per meter of positive elevation gain (Minetti average). */
export const RUN_ELEVATION_EQUIV_KM_PER_M = 0.008;

export interface RunEnergyParams {
  distanceM?: number | null;
  elevationGainM?: number | null;
  durationSec: number;
  weightKg: number;
  bmrPerHour: number;
  margariaNetKcalPerKgKm: number;
  streams?: WorkoutStreamsData | null;
}

/**
 * Pure biomechanical running energy expenditure:
 * 1) Stream-based Minetti (2002) integration over local slope grades (uphill + downhill).
 * 2) Macro fallback: Margaria net cost + elevation gain surcharge (equivalent flat km).
 */
export function computeRunBiomechanicalEnergy(
  params: RunEnergyParams
): WorkoutEnergyData | null {
  const {
    distanceM,
    elevationGainM,
    durationSec,
    weightKg,
    bmrPerHour,
    margariaNetKcalPerKgKm,
    streams,
  } = params;

  if (durationSec <= 0 || weightKg <= 0) return null;
  const hours = durationSec / 3600;
  const bmrDeducted = bmrPerHour * hours;

  // 1. Stream-based Minetti (2002) integration when speed + altitude streams exist
  if (
    streams &&
    streams.t.length >= 20 &&
    streams.speed &&
    streams.elev &&
    streams.speed.length === streams.t.length &&
    streams.elev.length === streams.t.length
  ) {
    let rawDistM = 0;
    let equivDistM = 0;
    let validSamples = 0;

    // 5-sample smoothed altitude window reduces GPS/barometric jitter on 1Hz grade
    const win = 5;
    for (let i = win; i < streams.t.length; i++) {
      const v = streams.speed[i];
      const eCur = streams.elev[i];
      const ePrev = streams.elev[i - win];
      if (typeof v !== "number" || v < 0.5 || v > 9.5) continue;
      const dt = clamp(streams.t[i] - streams.t[i - 1], 0.5, 15);
      const segDist = v * dt;
      if (segDist <= 0.2) continue;

      let mult = 1;
      if (typeof eCur === "number" && typeof ePrev === "number") {
        const dtWin = clamp(streams.t[i] - streams.t[i - win], 1, 60);
        const winDist = Math.max(segDist, v * dtWin);
        if (winDist >= 4) {
          const grade = clamp((eCur - ePrev) / winDist, -0.35, 0.35);
          mult = minettiGradeMultiplier(grade);
        }
      }

      rawDistM += segDist;
      equivDistM += segDist * mult;
      validSamples++;
    }

    if (validSamples >= 15 && rawDistM >= 200) {
      const avgFactor = equivDistM / rawDistM;
      const officialKm =
        distanceM && distanceM > 100 ? distanceM / 1000 : rawDistM / 1000;
      const eqFlatKm = officialKm * avgFactor;
      const flatNetKcal = margariaNetKcalPerKgKm * weightKg * officialKm;
      const netKcal = Math.max(0, margariaNetKcalPerKgKm * weightKg * eqFlatKm);
      const grossKcal = netKcal + bmrDeducted;
      const elevBonus = netKcal - flatNetKcal;

      const bonusLabel =
        Math.abs(elevBonus) >= 5
          ? ` (${elevBonus >= 0 ? "+" : ""}${Math.round(elevBonus)} kcal D+/D-)`
          : "";

      return {
        netKcal: roundTo(netKcal, 2),
        grossKcal: roundTo(grossKcal, 2),
        bmrDeductedKcal: roundTo(bmrDeducted, 2),
        method: `Course Margaria-Minetti NET${bonusLabel}`,
        source: "run_minetti_streams",
        elevationBonusKcal: roundTo(elevBonus, 1),
        equivalentFlatKm: roundTo(eqFlatKm, 2),
        referenceWeightKg: weightKg,
      };
    }
  }

  // 2. Macro fallback: Margaria flat + D+ equivalent distance surcharge
  if (distanceM && distanceM > 100) {
    const distKm = distanceM / 1000;
    const dPlusM = Math.max(0, elevationGainM ?? 0);
    const eqFlatKm = distKm + dPlusM * RUN_ELEVATION_EQUIV_KM_PER_M;
    const flatNetKcal = margariaNetKcalPerKgKm * weightKg * distKm;
    const netKcal = margariaNetKcalPerKgKm * weightKg * eqFlatKm;
    const grossKcal = netKcal + bmrDeducted;
    const elevBonus = netKcal - flatNetKcal;

    return {
      netKcal: roundTo(netKcal, 2),
      grossKcal: roundTo(grossKcal, 2),
      bmrDeductedKcal: roundTo(bmrDeducted, 2),
      method:
        dPlusM >= 20
          ? `Course Margaria NET + D+ (+${Math.round(elevBonus)} kcal)`
          : "Course Margaria NET",
      source: "run_margaria_elev",
      elevationBonusKcal: roundTo(elevBonus, 1),
      equivalentFlatKm: roundTo(eqFlatKm, 2),
      referenceWeightKg: weightKg,
    };
  }

  return null;
}

export interface BikeEnergyParams {
  durationSec: number;
  movingDurationSec?: number | null;
  distanceM?: number | null;
  elevationGainM?: number | null;
  workKj?: number | null;
  avgPowerW?: number | null;
  weightKg: number;
  bikeMassKg: number;
  bikeCrr: number;
  bikeCdA: number;
  cyclingEfficiency: number;
  bmrPerHour: number;
  streams?: WorkoutStreamsData | null;
}

/**
 * Internal cycling energy model:
 * 1) Real power meter (kJ or avgPowerW -> grossKcal = kJ / (4.1855 * eta)).
 * 2) Martin et al. (1998) cycling physics model integrated over speed + elevation streams.
 * 3) Martin et al. macro physics model from distance + D+ + moving duration + total mass.
 */
export function computeBikeInternalEnergy(
  params: BikeEnergyParams
): WorkoutEnergyData | null {
  const {
    durationSec,
    movingDurationSec,
    distanceM,
    elevationGainM,
    workKj,
    avgPowerW,
    weightKg,
    bikeMassKg,
    bikeCrr,
    bikeCdA,
    cyclingEfficiency,
    bmrPerHour,
    streams,
  } = params;

  if (durationSec <= 0 || weightKg <= 0) return null;
  const eff = clamp(cyclingEfficiency, 0.18, 0.28);
  const hours = durationSec / 3600;
  const bmrDeducted = bmrPerHour * hours;
  const activeSec =
    movingDurationSec && movingDurationSec > 60 ? movingDurationSec : durationSec;

  // 1. Real power meter priority
  const measuredKj =
    workKj && workKj > 0
      ? workKj
      : avgPowerW && avgPowerW > 0
        ? (avgPowerW * activeSec) / 1000
        : null;

  if (measuredKj && measuredKj > 0) {
    const grossKcal = (measuredKj * KCAL_PER_KJ) / eff;
    const netKcal = Math.max(0, grossKcal - bmrDeducted);
    return {
      netKcal: roundTo(netKcal, 2),
      grossKcal: roundTo(grossKcal, 2),
      bmrDeductedKcal: roundTo(bmrDeducted, 2),
      method: `Vélo Capteur Puissance (${Math.round(measuredKj)} kJ, η=${eff})`,
      source: "power_meter",
      estimatedWorkKj: roundTo(measuredKj, 1),
      referenceWeightKg: weightKg,
    };
  }

  const totalMassKg = weightKg + bikeMassKg;

  // 2. Martin et al. (1998) stream-based physics (gravity + rolling + aero)
  if (
    streams &&
    streams.t.length >= 20 &&
    streams.speed &&
    streams.speed.length === streams.t.length
  ) {
    const hasElev = Boolean(
      streams.elev && streams.elev.length === streams.t.length
    );
    const win = 5;
    let totalJoules = 0;
    let validSamples = 0;

    for (let i = win; i < streams.t.length; i++) {
      const v = streams.speed[i];
      if (typeof v !== "number" || v < 0.8 || v > 28) continue;
      const dt = clamp(streams.t[i] - streams.t[i - 1], 0.5, 15);
      let grade = 0;
      if (hasElev) {
        const eCur = streams.elev![i];
        const ePrev = streams.elev![i - win];
        if (typeof eCur === "number" && typeof ePrev === "number") {
          const dtWin = clamp(streams.t[i] - streams.t[i - win], 1, 60);
          const winDist = Math.max(v * dt, v * dtWin);
          if (winDist >= 8) {
            grade = clamp((eCur - ePrev) / winDist, -0.25, 0.25);
          }
        }
      }

      const cosT = 1 / Math.sqrt(1 + grade * grade);
      const sinT = grade * cosT;
      const pGravity = totalMassKg * GRAVITY * sinT * v;
      const pRolling = bikeCrr * totalMassKg * GRAVITY * cosT * v;
      const pAero = 0.5 * AIR_DENSITY * bikeCdA * v * v * v;
      const pWheel = pGravity + pRolling + pAero;
      if (pWheel > 0) {
        totalJoules += (pWheel / DRIVETRAIN_EFFICIENCY) * dt;
      }
      validSamples++;
    }

    if (validSamples >= 15 && totalJoules > 1000) {
      const estKj = totalJoules / 1000;
      const grossKcal = (estKj * KCAL_PER_KJ) / eff;
      const netKcal = Math.max(0, grossKcal - bmrDeducted);
      return {
        netKcal: roundTo(netKcal, 2),
        grossKcal: roundTo(grossKcal, 2),
        bmrDeductedKcal: roundTo(bmrDeducted, 2),
        method: `Vélo Physique Martin (streams, ~${Math.round(estKj)} kJ, η=${eff})`,
        source: "cycling_physics_streams",
        estimatedWorkKj: roundTo(estKj, 1),
        referenceWeightKg: weightKg,
      };
    }
  }

  // 3. Macro Martin et al. physics from distance + D+ + avg speed
  if (distanceM && distanceM > 500 && activeSec > 60) {
    const vAvg = clamp(distanceM / activeSec, 2.5, 14.5);
    const dPlusM = Math.max(0, elevationGainM ?? 0);
    const wGravity = totalMassKg * GRAVITY * dPlusM;
    const wRolling = bikeCrr * totalMassKg * GRAVITY * distanceM;
    const wAero = 0.5 * AIR_DENSITY * bikeCdA * vAvg * vAvg * distanceM;
    // On hilly loops, downhill coasting offsets part of the flat rolling/aero work
    const downhillOffset = Math.min(wGravity * 0.35, (wRolling + wAero) * 0.3);
    const estKj =
      Math.max(1000, wGravity + wRolling + wAero - downhillOffset) /
      DRIVETRAIN_EFFICIENCY /
      1000;

    const grossKcal = (estKj * KCAL_PER_KJ) / eff;
    const netKcal = Math.max(0, grossKcal - bmrDeducted);
    return {
      netKcal: roundTo(netKcal, 2),
      grossKcal: roundTo(grossKcal, 2),
      bmrDeductedKcal: roundTo(bmrDeducted, 2),
      method: `Vélo Physique Martin (D+ + aéro, ~${Math.round(estKj)} kJ, η=${eff})`,
      source: "cycling_physics_macro",
      estimatedWorkKj: roundTo(estKj, 1),
      referenceWeightKg: weightKg,
    };
  }

  return null;
}

export interface RunSportStepsParams {
  durationSec: number;
  movingDurationSec?: number | null;
  distanceM?: number | null;
  avgCadence?: number | null;
  fitTotalStrides?: number | null;
  streams?: WorkoutStreamsData | null;
  runStepsPerKm: number;
  cachedSteps?: number | null;
  cachedSource?: SportStepsSource | null;
  isCompleted?: boolean;
}

export interface RunSportStepsResult {
  steps: number;
  source: SportStepsSource;
  detail: string;
}

export function formatSportStepsSourceLabel(source: SportStepsSource | null | undefined): string {
  switch (source) {
    case "fit_strides":
      return "FIT natif";
    case "cadence_stream":
      return "stream cadence";
    case "avg_cadence":
      return "cadence × durée active";
    case "distance_fallback":
      return "estimation distance";
    case "duration_fallback":
      return "estimation durée";
    default:
      return "estimation";
  }
}

function integrateCadenceStreamSteps(
  streams: WorkoutStreamsData | null | undefined,
  activeDurationSec: number
): number | null {
  if (
    !streams ||
    !streams.cadence ||
    streams.t.length < 2 ||
    streams.cadence.length !== streams.t.length
  ) {
    return null;
  }

  const cadSpm = normalizeRunCadenceStreamSpm(streams.cadence);
  const hasSpeed = Boolean(streams.speed && streams.speed.length === streams.t.length);

  let totalSteps = 0;
  let coveredSec = 0;
  let dropoutSec = 0;
  let validSegments = 0;

  for (let i = 1; i < streams.t.length; i++) {
    const dt = streams.t[i] - streams.t[i - 1];
    // Ignore timestamp glitches and pauses / recording gaps > 15s
    if (dt <= 0 || dt > 15) continue;

    const cCur = cadSpm[i];
    const cPrev = cadSpm[i - 1];
    const segCad =
      cCur != null && cPrev != null
        ? (cCur + cPrev) / 2
        : cCur != null
          ? cCur
          : null;

    if (segCad != null && segCad >= 40) {
      totalSteps += (segCad * dt) / 60;
      coveredSec += dt;
      validSegments++;
    } else if (hasSpeed) {
      const spd = streams.speed![i] ?? streams.speed![i - 1];
      // Moving at running/brisk-walking speed without cadence => cadence sensor dropout
      if (typeof spd === "number" && spd >= 1.2) {
        dropoutSec += dt;
      }
    }
  }

  if (validSegments < 5 || totalSteps <= 0) return null;
  const minRequiredCovered = Math.min(30, activeDurationSec * 0.25);
  if (coveredSec < minRequiredCovered) return null;
  if (activeDurationSec > 0 && dropoutSec > activeDurationSec * 0.25) return null;

  return Math.round(totalSteps);
}

/**
 * Computes exact running/trail sport steps to deduct from daily watch steps (zero double-counting):
 * 1) Native FIT session totalStrides * 2 (with anti-anomaly sanity guard).
 * 2) Time-integrated cadence stream: sum(cadence_spm(t) * dt / 60) (excludes pauses, includes trail uphill walking).
 * 3) Average cadence (normalized spm) * active moving duration (movingDurationSec ?? durationSec).
 * 4) Fallback for planned/manual workouts without cadence: distanceKm * runStepsPerKm (or durationMin * 165).
 */
export function computeRunSportSteps(params: RunSportStepsParams): RunSportStepsResult {
  const {
    durationSec,
    movingDurationSec,
    distanceM,
    avgCadence,
    fitTotalStrides,
    streams,
    runStepsPerKm,
    cachedSteps,
    cachedSource,
    isCompleted = true,
  } = params;

  const safeDurationSec = Math.max(0, durationSec);
  const activeDurationSec =
    movingDurationSec != null &&
    movingDurationSec > 30 &&
    (safeDurationSec <= 0 || movingDurationSec <= safeDurationSec + 5)
      ? movingDurationSec
      : safeDurationSec;
  const activeDurationMin = activeDurationSec / 60;
  const durationMin = safeDurationSec / 60;

  // Reuse high-precision cached steps (FIT native or cadence stream) when streams are not loaded
  if (
    isCompleted &&
    !streams &&
    cachedSteps != null &&
    cachedSteps > 0 &&
    (cachedSource === "fit_strides" || cachedSource === "cadence_stream")
  ) {
    return {
      steps: Math.round(cachedSteps),
      source: cachedSource,
      detail: formatSportStepsSourceLabel(cachedSource),
    };
  }

  const streamSteps = isCompleted ? integrateCadenceStreamSteps(streams, activeDurationSec) : null;
  const normalizedAvgCad = isCompleted ? normalizeRunCadenceSpm(avgCadence) : null;
  const avgCadSteps =
    normalizedAvgCad != null && activeDurationMin > 0
      ? Math.round(normalizedAvgCad * activeDurationMin)
      : null;

  // 1. Native FIT totalStrides * 2 with anti-anomaly guard
  if (isCompleted && fitTotalStrides != null && Number.isFinite(fitTotalStrides) && fitTotalStrides > 0) {
    const candidateSteps = Math.round(fitTotalStrides * 2);
    const impliedSpm = activeDurationMin > 0 ? candidateSteps / activeDurationMin : 0;
    const withinPhysio = impliedSpm >= 40 && impliedSpm <= 240;
    const refSteps = streamSteps ?? avgCadSteps;
    const coherentWithRef =
      refSteps == null ||
      (candidateSteps >= refSteps * 0.7 && candidateSteps <= refSteps * 1.3);

    if (withinPhysio && coherentWithRef) {
      return {
        steps: candidateSteps,
        source: "fit_strides",
        detail: formatSportStepsSourceLabel("fit_strides"),
      };
    }
  }

  // 2. Integrated cadence stream
  if (streamSteps != null && streamSteps > 0) {
    return {
      steps: streamSteps,
      source: "cadence_stream",
      detail: formatSportStepsSourceLabel("cadence_stream"),
    };
  }

  // 3. Normalized average cadence * active moving duration
  if (avgCadSteps != null && avgCadSteps > 0 && normalizedAvgCad != null) {
    return {
      steps: avgCadSteps,
      source: "avg_cadence",
      detail: `${Math.round(normalizedAvgCad)} spm × ${roundTo(activeDurationMin, 0)} min`,
    };
  }

  // 4. Fallback for planned/manual workouts without cadence
  const distanceKm = (distanceM ?? 0) / 1000;
  if (distanceKm > 0) {
    return {
      steps: Math.round(distanceKm * runStepsPerKm),
      source: "distance_fallback",
      detail: `estimation ${runStepsPerKm} pas/km`,
    };
  }

  return {
    steps: Math.round(durationMin * 165),
    source: "duration_fallback",
    detail: "estimation 165 spm",
  };
}
