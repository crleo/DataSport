import type {
  LeafWorkoutStep,
  StrengthSet,
  TssSource,
  WorkoutAnalyticsData,
  WorkoutStep,
  WorkoutStreamsData,
  WorkoutTssCandidates,
  ZoneKey,
} from "@/lib/schemas/workout";
import type { SportType } from "@/lib/schemas/settings";
import {
  classifyHrZone,
  classifyPaceZone,
  classifyPowerZone,
  type ThresholdSnapshot,
} from "@/lib/physiology/zones";
import { clamp, roundTo } from "@/lib/utils";
import type { SessionDynamicsSummary } from "@/lib/import/types";
import {
  computeBiomechanicsAndDurability,
  resolveDominantZone,
} from "@/lib/physiology/biomechanics";
import { computeWorkoutCurves } from "@/lib/physiology/curves";

export const WORKOUT_ANALYTICS_VERSION = 7;

/** Computes Coggan Normalized Power (30s rolling mean ^ 4 -> mean -> 4th root). */
export function computeNormalizedPower(
  power: Array<number | null>,
  t?: number[]
): number | null {
  const valid = power.filter((p): p is number => typeof p === "number" && p >= 0);
  if (valid.length < 30) {
    return valid.length > 0
      ? roundTo(valid.reduce((a, b) => a + b, 0) / valid.length, 1)
      : null;
  }

  // Approximate sample interval in seconds (default 1s)
  let stepSec = 1;
  if (t && t.length > 2) {
    const span = t[t.length - 1] - t[0];
    if (span > 0) stepSec = Math.max(1, Math.round(span / (t.length - 1)));
  }
  const win = Math.max(1, Math.round(30 / stepSec));

  let rollingSum = 0;
  let sumPow4 = 0;
  let count = 0;

  for (let i = 0; i < valid.length; i++) {
    rollingSum += valid[i];
    if (i >= win) rollingSum -= valid[i - win];
    if (i >= win - 1) {
      const avg30 = rollingSum / win;
      sumPow4 += avg30 ** 4;
      count++;
    }
  }

  if (count === 0) return null;
  return roundTo((sumPow4 / count) ** 0.25, 1);
}

/** Minetti (2002) relative running energy cost factor for slope grade g (-0.45..+0.45). */
export function minettiGradeMultiplier(grade: number): number {
  const g = clamp(grade, -0.35, 0.35);
  const cost =
    155.4 * g ** 5 -
    30.4 * g ** 4 -
    43.3 * g ** 3 +
    46.3 * g ** 2 +
    19.5 * g +
    3.6;
  return clamp(cost / 3.6, 0.65, 3.2);
}

/**
 * Computes Grade Adjusted Pace (GAP) & equivalent flat speed stream with smoothed
 * elevation grade (~10s/40m window) to suppress 1s GPS/barometer jitter.
 */
export function computeGapStream(
  speed: Array<number | null>,
  elev?: Array<number | null>,
  t?: number[]
): { gapSecKm: Array<number | null>; gapSpeed: Array<number | null> } {
  const n = speed.length;
  const gapSpeed: Array<number | null> = new Array(n).fill(null);
  const gapSecKm: Array<number | null> = new Array(n).fill(null);
  if (n === 0) return { gapSecKm, gapSpeed };

  // Build cumulative distance array for clean smoothed grade window
  const cumDist = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    const dt = t && t[i] != null && t[i - 1] != null ? clamp(t[i] - t[i - 1], 0, 15) : 1;
    const v = speed[i] ?? speed[i - 1] ?? 0;
    cumDist[i] = cumDist[i - 1] + (typeof v === "number" && v > 0 && v < 12 ? v * dt : 0);
  }

  let left = 0;
  for (let i = 0; i < n; i++) {
    const v = speed[i];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0.8 || v > 9.5) continue;
    let mult = 1;
    if (elev && elev[i] != null) {
      // Advance left pointer to maintain ~45m / ~12s grade smoothing window
      while (left < i - 1 && cumDist[i] - cumDist[left + 1] >= 45) {
        left += 1;
      }
      const dDist = cumDist[i] - cumDist[left];
      const refEle = elev[left];
      if (dDist >= 12 && refEle != null) {
        const grade = (elev[i]! - refEle) / dDist;
        mult = minettiGradeMultiplier(grade);
      } else if (i > 0 && elev[i - 1] != null) {
        const dt = t && t[i] != null && t[i - 1] != null ? Math.max(1, t[i] - t[i - 1]) : 1;
        const dist = v * dt;
        if (dist > 1) {
          mult = minettiGradeMultiplier((elev[i]! - elev[i - 1]!) / dist);
        }
      }
    }
    const eqSpeed = v * mult;
    gapSpeed[i] = roundTo(eqSpeed, 3);
    gapSecKm[i] = eqSpeed > 0.5 ? roundTo(1000 / eqSpeed, 1) : null;
  }
  return { gapSecKm, gapSpeed };
}

/**
 * Computes Normalized Graded Pace (sec/km) using 30s rolling mean on smoothed
 * Minetti graded speed, then 4th-power average (true Coggan/TrainingPeaks NGP).
 */
export function computeNgpSecKm(
  speed: Array<number | null>,
  elev?: Array<number | null>,
  t?: number[]
): number | null {
  const { gapSpeed } = computeGapStream(speed, elev, t);
  const validPairs: Array<{ sec: number; spd: number }> = [];
  for (let i = 0; i < gapSpeed.length; i++) {
    const s = gapSpeed[i];
    if (typeof s === "number" && Number.isFinite(s) && s > 0.5) {
      validPairs.push({ sec: t?.[i] ?? i, spd: s });
    }
  }
  if (validPairs.length === 0) return null;

  // 30-second rolling average before 4th-power weighting when span >= 30s
  const totalSpan = validPairs[validPairs.length - 1].sec - validPairs[0].sec;
  if (validPairs.length >= 30 && totalSpan >= 30) {
    let left = 0;
    let rollingSum = 0;
    let sumPow4 = 0;
    let count = 0;

    for (let right = 0; right < validPairs.length; right++) {
      rollingSum += validPairs[right].spd;
      while (left < right && validPairs[right].sec - validPairs[left].sec > 30) {
        rollingSum -= validPairs[left].spd;
        left += 1;
      }
      if (validPairs[right].sec - validPairs[0].sec >= 25) {
        const avg30 = rollingSum / (right - left + 1);
        sumPow4 += avg30 ** 4;
        count += 1;
      }
    }
    if (count > 0) {
      const ngSpeed = (sumPow4 / count) ** 0.25;
      return ngSpeed > 0 ? roundTo(1000 / ngSpeed, 1) : null;
    }
  }

  const meanPow4 =
    validPairs.reduce((acc, p) => acc + p.spd ** 4, 0) / validPairs.length;
  const ngSpeed = meanPow4 ** 0.25;
  if (ngSpeed <= 0) return null;
  return roundTo(1000 / ngSpeed, 1);
}

/** Resolves active moving duration (excluding long stops) for accurate TSS computation. */
export function resolveActiveDurationSec(params: {
  durationSec: number;
  movingDurationSec?: number | null;
  streams?: WorkoutStreamsData | null;
  sport: SportType;
}): number {
  const { durationSec, movingDurationSec, streams, sport } = params;
  if (
    typeof movingDurationSec === "number" &&
    movingDurationSec > 30 &&
    movingDurationSec <= durationSec
  ) {
    return Math.round(movingDurationSec);
  }
  if (streams && streams.t.length >= 10 && (streams.speed || streams.power)) {
    let active = 0;
    for (let i = 1; i < streams.t.length; i++) {
      const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
      const spd = streams.speed?.[i] ?? 0;
      const pwr = streams.power?.[i] ?? 0;
      const moving =
        sport === "bike"
          ? pwr > 15 || spd > 0.8
          : sport === "run"
            ? spd > 0.5
            : true;
      if (moving) active += dt;
    }
    if (active >= 30) return Math.round(Math.min(durationSec, active));
  }
  return Math.max(0, Math.round(durationSec));
}

/** Computes Swim TSS (sTSS) using TrainingPeaks cubic drag model vs CSS (sec/100m). */
export function computeSwimTss(
  durationSec: number,
  paceSec100m: number,
  cssSec100m: number
): { tss: number; intensityFactor: number } {
  if (durationSec <= 0 || paceSec100m <= 0 || cssSec100m <= 0) {
    return { tss: 0, intensityFactor: 0 };
  }
  const intensityFactor = clamp(cssSec100m / paceSec100m, 0.4, 1.35);
  const tss = (durationSec / 3600) * intensityFactor ** 3 * 100;
  return { tss: roundTo(tss, 1), intensityFactor: roundTo(intensityFactor, 3) };
}

/**
 * Integrates hrTSS second-by-second from HR stream (far more accurate for intervals
 * than flat average HR), falling back to average HR when no stream exists.
 */
export function computeStreamHrTss(params: {
  streams?: WorkoutStreamsData | null;
  activeDurationSec: number;
  avgHr?: number | null;
  lt2Hr: number;
}): { tss: number; intensityFactor: number } | null {
  const { streams, activeDurationSec, avgHr, lt2Hr } = params;
  if (lt2Hr <= 0) return null;

  if (streams?.hr && streams.t.length >= 10) {
    let tssSum = 0;
    let totalSec = 0;
    let ifSqSum = 0;
    for (let i = 1; i < streams.t.length; i++) {
      const hr = streams.hr[i];
      if (typeof hr !== "number" || hr < 50) continue;
      const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
      if (dt <= 0) continue;
      const instIf = clamp(hr / lt2Hr, 0.3, 1.25);
      tssSum += (dt / 3600) * instIf * instIf * 100;
      ifSqSum += instIf * instIf * dt;
      totalSec += dt;
    }
    if (totalSec >= 30) {
      const effIf = Math.sqrt(ifSqSum / totalSec);
      return { tss: roundTo(tssSum, 1), intensityFactor: roundTo(effIf, 3) };
    }
  }

  if (avgHr && avgHr > 40 && activeDurationSec > 0) {
    return computeHrTss(activeDurationSec, avgHr, lt2Hr);
  }
  return null;
}

/** Computes all valid TSS candidates for a workout and selects the primary or user-locked source. */
export function resolveWorkoutTss(params: {
  sport: SportType;
  durationSec: number;
  movingDurationSec?: number | null;
  distanceM?: number | null;
  avgHr?: number | null;
  avgPaceSecKm?: number | null;
  ngpSecKm?: number | null;
  avgPowerW?: number | null;
  normalizedPowerW?: number | null;
  streams?: WorkoutStreamsData | null;
  thresholds: ThresholdSnapshot;
  preferredSource?: TssSource | null;
  manualTss?: number | null;
}): {
  tss: number | null;
  intensityFactor: number | null;
  source: TssSource | null;
  candidates: WorkoutTssCandidates;
} {
  const {
    sport,
    durationSec,
    movingDurationSec,
    distanceM,
    avgHr,
    avgPaceSecKm,
    ngpSecKm,
    avgPowerW,
    normalizedPowerW,
    streams,
    thresholds,
    preferredSource,
    manualTss,
  } = params;

  const activeSec = resolveActiveDurationSec({
    durationSec,
    movingDurationSec,
    streams,
    sport,
  });

  const candidates: WorkoutTssCandidates = {};

  if (sport === "bike" && (normalizedPowerW ?? avgPowerW) && activeSec > 0) {
    candidates.power = computeBikeTss(
      activeSec,
      (normalizedPowerW ?? avgPowerW)!,
      thresholds.bikeLt2Watts
    );
  }

  if (sport === "run" && (ngpSecKm ?? avgPaceSecKm) && activeSec > 0) {
    candidates.pace = computeRunTss(
      activeSec,
      (ngpSecKm ?? avgPaceSecKm)!,
      thresholds.runLt2PaceSec
    );
  }

  if (sport === "swim" && distanceM && distanceM >= 100 && activeSec > 0) {
    const pace100m = (activeSec / distanceM) * 100;
    candidates.swim = computeSwimTss(activeSec, pace100m, thresholds.swimCssSec100m);
  }

  const lt2Hr = sport === "bike" ? thresholds.bikeLt2Hr : thresholds.runLt2Hr;
  const hrRes = computeStreamHrTss({
    streams,
    activeDurationSec: activeSec,
    avgHr,
    lt2Hr,
  });
  if (hrRes) candidates.hr = hrRes;

  // Respect user-locked source when valid
  if (preferredSource === "manual" && manualTss != null) {
    return { tss: roundTo(manualTss, 1), intensityFactor: null, source: "manual", candidates };
  }
  if (preferredSource && preferredSource !== "manual" && candidates[preferredSource]) {
    const picked = candidates[preferredSource]!;
    return {
      tss: picked.tss,
      intensityFactor: picked.intensityFactor,
      source: preferredSource,
      candidates,
    };
  }

  // Default hierarchy: power (bike) -> pace/NGP (run) -> swim CSS (swim) -> hrTSS
  const order: Array<Exclude<TssSource, "manual">> =
    sport === "bike"
      ? ["power", "hr"]
      : sport === "run"
        ? ["pace", "hr"]
        : sport === "swim"
          ? ["swim", "hr"]
          : ["hr"];

  for (const key of order) {
    const c = candidates[key];
    if (c) {
      return { tss: c.tss, intensityFactor: c.intensityFactor, source: key, candidates };
    }
  }
  return { tss: null, intensityFactor: null, source: null, candidates };
}

export function computeBikeTss(
  durationSec: number,
  npW: number,
  ftpW: number
): { tss: number; intensityFactor: number } {
  if (durationSec <= 0 || npW <= 0 || ftpW <= 0) {
    return { tss: 0, intensityFactor: 0 };
  }
  const intensityFactor = npW / ftpW;
  const tss = ((durationSec * npW * intensityFactor) / (ftpW * 3600)) * 100;
  return { tss: roundTo(tss, 1), intensityFactor: roundTo(intensityFactor, 3) };
}

export function computeRunTss(
  durationSec: number,
  paceSecKm: number,
  lt2PaceSecKm: number
): { tss: number; intensityFactor: number } {
  if (durationSec <= 0 || paceSecKm <= 0 || lt2PaceSecKm <= 0) {
    return { tss: 0, intensityFactor: 0 };
  }
  const intensityFactor = clamp(lt2PaceSecKm / paceSecKm, 0.35, 1.45);
  const tss = (durationSec / 3600) * intensityFactor * intensityFactor * 100;
  return { tss: roundTo(tss, 1), intensityFactor: roundTo(intensityFactor, 3) };
}

export function computeHrTss(
  durationSec: number,
  avgHr: number,
  lt2Hr: number
): { tss: number; intensityFactor: number } {
  if (durationSec <= 0 || avgHr <= 0 || lt2Hr <= 0) {
    return { tss: 0, intensityFactor: 0 };
  }
  const intensityFactor = clamp(avgHr / lt2Hr, 0.35, 1.25);
  const tss = (durationSec / 3600) * intensityFactor * intensityFactor * 100;
  return { tss: roundTo(tss, 1), intensityFactor: roundTo(intensityFactor, 3) };
}

export function computeTrimp(
  durationSec: number,
  avgHr: number,
  restingHr: number,
  maxHr: number,
  sex: "M" | "F" = "M"
): number {
  if (durationSec <= 0 || avgHr <= restingHr || maxHr <= restingHr) return 0;
  const durationMin = durationSec / 60;
  const hrr = clamp((avgHr - restingHr) / (maxHr - restingHr), 0, 1.1);
  const k = sex === "F" ? 1.67 : 1.92;
  return roundTo(durationMin * hrr * 0.64 * Math.exp(k * hrr), 1);
}

export function computeSrpe(durationSec: number, rpe: number): number {
  if (durationSec <= 0 || rpe <= 0) return 0;
  return roundTo((durationSec / 60) * rpe, 1);
}

export function flattenWorkoutSteps(steps: WorkoutStep[]): LeafWorkoutStep[] {
  const flat: LeafWorkoutStep[] = [];
  for (const step of steps) {
    if (step.type === "repeat") {
      for (let i = 0; i < step.repeats; i++) {
        flat.push(...step.steps);
      }
    } else {
      flat.push(step);
    }
  }
  return flat;
}

const ZONE_IF_DEFAULT: Record<ZoneKey, number> = {
  Z1: 0.72,
  Z2: 0.9,
  Z3: 1.08,
};

/** Estimates total duration, distance, TSS, and zone distribution from unified WorkoutStep[]. */
export function estimateWorkoutFromSteps(
  steps: WorkoutStep[],
  sport: SportType,
  thresholds: ThresholdSnapshot
): {
  durationSec: number;
  distanceM: number;
  tss: number;
  zoneSec: { z1: number; z2: number; z3: number };
} {
  const flat = flattenWorkoutSteps(steps);
  let durationSec = 0;
  let distanceM = 0;
  let tss = 0;
  const zoneSec = { z1: 0, z2: 0, z3: 0 };

  for (const step of flat) {
    const zone = step.targetZone ?? "Z1";
    let stepDur = step.durationSec ?? 0;
    let stepDist = step.distanceM ?? 0;

    // Infer duration from distance or distance from duration for run/swim
    const refPaceSecKm =
      step.targetPaceSecKm ??
      (zone === "Z1"
        ? thresholds.runLt1PaceSec * 1.06
        : zone === "Z2"
          ? (thresholds.runLt1PaceSec + thresholds.runLt2PaceSec) / 2
          : thresholds.runLt2PaceSec * 0.92);

    if (stepDur === 0 && stepDist > 0) {
      if (sport === "run") {
        stepDur = Math.round((stepDist / 1000) * refPaceSecKm);
      } else if (sport === "swim") {
        const mult = zone === "Z1" ? 1.08 : zone === "Z2" ? 1.0 : 0.93;
        stepDur = Math.round((stepDist / 100) * thresholds.swimCssSec100m * mult);
      } else if (sport === "bike") {
        const speedKmh = zone === "Z1" ? 27 : zone === "Z2" ? 32 : 36;
        stepDur = Math.round((stepDist / 1000 / speedKmh) * 3600);
      }
    } else if (stepDist === 0 && stepDur > 0 && sport === "run") {
      stepDist = Math.round((stepDur / refPaceSecKm) * 1000);
    }

    const intensityFactor =
      step.targetPowerW && thresholds.bikeLt2Watts > 0
        ? clamp(step.targetPowerW / thresholds.bikeLt2Watts, 0.4, 1.4)
        : step.targetPaceSecKm && thresholds.runLt2PaceSec > 0
          ? clamp(thresholds.runLt2PaceSec / step.targetPaceSecKm, 0.4, 1.4)
          : ZONE_IF_DEFAULT[zone];

    durationSec += stepDur;
    distanceM += stepDist;
    tss += (stepDur / 3600) * intensityFactor * intensityFactor * 100;

    if (zone === "Z1") zoneSec.z1 += stepDur;
    else if (zone === "Z2") zoneSec.z2 += stepDur;
    else zoneSec.z3 += stepDur;
  }

  return {
    durationSec: Math.round(durationSec),
    distanceM: Math.round(distanceM),
    tss: roundTo(tss, 1),
    zoneSec,
  };
}

export function computeStrengthSummary(sets: StrengthSet[] | null | undefined): {
  tonnageKg: number;
  heavySets: number;
  totalSets: number;
} {
  if (!sets || sets.length === 0) {
    return { tonnageKg: 0, heavySets: 0, totalSets: 0 };
  }
  let tonnageKg = 0;
  let heavySets = 0;
  let totalSets = 0;
  for (const s of sets) {
    totalSets += s.sets;
    tonnageKg += s.sets * s.reps * s.loadKg;
    if (s.loadKg > 0 && s.reps <= 8 && s.region !== "mobility") {
      heavySets += s.sets;
    }
  }
  return { tonnageKg: roundTo(tonnageKg, 1), heavySets, totalSets };
}

/**
 * Computes aerobic decoupling (Pw:Hr for bike, Pa:Hr for run) by comparing
 * first-half vs second-half Efficiency Factor (Output / HR).
 */
export function computeAerobicDecoupling(
  streams: WorkoutStreamsData,
  sport: SportType
): { decouplingPct: number | null; efficiencyFactor: number | null } {
  const hr = streams.hr;
  if (!hr || hr.length < 120) {
    return { decouplingPct: null, efficiencyFactor: null };
  }
  const output = sport === "bike" ? streams.power : streams.speed;
  if (!output || output.length !== hr.length) {
    return { decouplingPct: null, efficiencyFactor: null };
  }

  const pairs: Array<{ out: number; hr: number }> = [];
  for (let i = 0; i < hr.length; i++) {
    const h = hr[i];
    const o = output[i];
    if (typeof h === "number" && h >= 90 && typeof o === "number" && o > 0) {
      pairs.push({ out: o, hr: h });
    }
  }
  if (pairs.length < 120) {
    return { decouplingPct: null, efficiencyFactor: null };
  }

  const mid = Math.floor(pairs.length / 2);
  const first = pairs.slice(0, mid);
  const second = pairs.slice(mid);

  const avgOut1 = first.reduce((s, p) => s + p.out, 0) / first.length;
  const avgHr1 = first.reduce((s, p) => s + p.hr, 0) / first.length;
  const avgOut2 = second.reduce((s, p) => s + p.out, 0) / second.length;
  const avgHr2 = second.reduce((s, p) => s + p.hr, 0) / second.length;

  const ef1 = avgOut1 / avgHr1;
  const ef2 = avgOut2 / avgHr2;
  if (ef1 <= 0) return { decouplingPct: null, efficiencyFactor: null };

  const decouplingPct = roundTo(((ef1 - ef2) / ef1) * 100, 1);
  const totalOut = pairs.reduce((s, p) => s + p.out, 0) / pairs.length;
  const totalHr = pairs.reduce((s, p) => s + p.hr, 0) / pairs.length;
  // For run speed (m/s), express EF as (m/min)/bpm for readable numbers; for bike, W/bpm
  const efScale = sport === "run" ? 60 : 1;
  return {
    decouplingPct,
    efficiencyFactor: roundTo((totalOut * efScale) / totalHr, 3),
  };
}

/** Pre-computes WorkoutAnalyticsData (3-zone distribution, decoupling, biomechanics, economy, durability). */
export function computeWorkoutAnalytics(params: {
  sport: SportType;
  durationSec: number;
  distanceM?: number | null;
  avgHr?: number | null;
  avgPaceSecKm?: number | null;
  ngpSecKm?: number | null;
  avgPowerW?: number | null;
  normalizedPowerW?: number | null;
  avgCadence?: number | null;
  weightKg?: number | null;
  streams?: WorkoutStreamsData | null;
  sessionDynamics?: SessionDynamicsSummary | null;
  steps?: WorkoutStep[] | null;
  strengthSets?: StrengthSet[] | null;
  thresholds: ThresholdSnapshot;
}): WorkoutAnalyticsData {
  const {
    sport,
    durationSec,
    distanceM,
    avgHr,
    avgPaceSecKm,
    ngpSecKm,
    avgPowerW,
    normalizedPowerW,
    avgCadence,
    weightKg,
    streams,
    sessionDynamics,
    steps,
    strengthSets,
    thresholds,
  } = params;
  const zoneSec = { z1: 0, z2: 0, z3: 0 };
  let zoneSource: WorkoutAnalyticsData["zoneSource"] = "none";

  if (streams && streams.t.length > 1) {
    const hasPower =
      sport === "bike" &&
      Boolean(streams.power?.some((v) => typeof v === "number" && v > 0));
    const hasPace =
      sport === "run" &&
      Boolean(streams.pace?.some((v) => typeof v === "number" && v > 0));
    const hasHr = Boolean(streams.hr?.some((v) => typeof v === "number" && v > 0));

    if (hasPower || hasPace || hasHr) {
      zoneSource = hasPower ? "power" : hasPace ? "pace" : "hr";
      for (let i = 0; i < streams.t.length; i++) {
        const dt =
          i === 0
            ? 1
            : clamp(streams.t[i] - streams.t[i - 1], 0, 15);
        let z: ZoneKey | null = null;
        if (hasPower && streams.power?.[i] != null) {
          z = classifyPowerZone(
            streams.power[i]!,
            thresholds.bikeLt1Watts,
            thresholds.bikeLt2Watts
          );
        } else if (hasPace && streams.pace?.[i] != null && streams.pace[i]! > 0) {
          z = classifyPaceZone(
            streams.pace[i]!,
            thresholds.runLt1PaceSec,
            thresholds.runLt2PaceSec
          );
        } else if (hasHr && streams.hr?.[i] != null && streams.hr[i]! > 0) {
          const lt1 = sport === "bike" ? thresholds.bikeLt1Hr : thresholds.runLt1Hr;
          const lt2 = sport === "bike" ? thresholds.bikeLt2Hr : thresholds.runLt2Hr;
          z = classifyHrZone(streams.hr[i]!, lt1, lt2);
        }
        if (z === "Z1") zoneSec.z1 += dt;
        else if (z === "Z2") zoneSec.z2 += dt;
        else if (z === "Z3") zoneSec.z3 += dt;
      }
    }
  }

  if (zoneSource === "none" && steps && steps.length > 0) {
    const est = estimateWorkoutFromSteps(steps, sport, thresholds);
    zoneSec.z1 = est.zoneSec.z1;
    zoneSec.z2 = est.zoneSec.z2;
    zoneSec.z3 = est.zoneSec.z3;
    zoneSource = "structure";
  } else if (zoneSource === "none" && avgHr && durationSec > 0) {
    const lt1 = sport === "bike" ? thresholds.bikeLt1Hr : thresholds.runLt1Hr;
    const lt2 = sport === "bike" ? thresholds.bikeLt2Hr : thresholds.runLt2Hr;
    const z = classifyHrZone(avgHr, lt1, lt2);
    zoneSec[z.toLowerCase() as "z1" | "z2" | "z3"] = durationSec;
    zoneSource = "hr";
  }

  const { decouplingPct, efficiencyFactor } = streams
    ? computeAerobicDecoupling(streams, sport)
    : { decouplingPct: null, efficiencyFactor: null };

  const strength = computeStrengthSummary(strengthSets);
  const neuromuscularMin = roundTo(zoneSec.z3 / 60 + strength.heavySets * 1.5, 1);
  const dominantZone = resolveDominantZone(zoneSec);

  const { biomechanics, economy, durability } = computeBiomechanicsAndDurability({
    sport,
    durationSec,
    distanceM,
    avgHr,
    avgPaceSecKm,
    ngpSecKm,
    avgPowerW,
    normalizedPowerW,
    avgCadence,
    weightKg,
    decouplingPct,
    efficiencyFactor,
    streams,
    sessionDynamics,
  });

  const curves = computeWorkoutCurves({ sport, streams });

  return {
    version: WORKOUT_ANALYTICS_VERSION,
    zoneSec: {
      z1: Math.round(zoneSec.z1),
      z2: Math.round(zoneSec.z2),
      z3: Math.round(zoneSec.z3),
    },
    zoneSource,
    dominantZone,
    decouplingPct,
    efficiencyFactor,
    mechanicalTonnageKg: strength.tonnageKg,
    heavyStrengthSets: strength.heavySets,
    neuromuscularMin,
    biomechanics,
    economy,
    durability,
    curves,
  };
}
