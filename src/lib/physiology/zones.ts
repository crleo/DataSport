import type { AthleteProfileRow, ThresholdHistoryRow } from "@/db/schema";
import type { ZoneKey } from "@/lib/schemas/workout";
import { roundTo } from "@/lib/utils";

export interface ThresholdSnapshot {
  runLt1Hr: number;
  runLt2Hr: number;
  runLt1PaceSec: number; // sec/km (slower = higher number)
  runLt2PaceSec: number; // sec/km (faster = lower number)
  bikeLt1Hr: number;
  bikeLt2Hr: number;
  bikeLt1Watts: number;
  bikeLt2Watts: number; // FTP
  swimCssSec100m: number;
  restingHr: number;
  maxHr: number;
}

export function profileToThresholds(profile: AthleteProfileRow): ThresholdSnapshot {
  return {
    runLt1Hr: profile.runLt1Hr,
    runLt2Hr: profile.runLt2Hr,
    runLt1PaceSec: profile.runLt1PaceSec,
    runLt2PaceSec: profile.runLt2PaceSec,
    bikeLt1Hr: profile.bikeLt1Hr,
    bikeLt2Hr: profile.bikeLt2Hr,
    bikeLt1Watts: profile.bikeLt1Watts,
    bikeLt2Watts: profile.bikeLt2Watts,
    swimCssSec100m: profile.swimCssSec100m,
    restingHr: profile.restingHr,
    maxHr: profile.maxHr,
  };
}

/**
 * Resolves the thresholds valid on a specific date (`YYYY-MM-DD`).
 * Picks the latest entry in `history` with `effectiveDate <= date`.
 * Falls back to the earliest history record if date predates all history, or current profile.
 */
export function resolveThresholdsAtDate(
  date: string,
  history: ThresholdHistoryRow[],
  fallbackProfile: AthleteProfileRow
): ThresholdSnapshot {
  if (history.length === 0) return profileToThresholds(fallbackProfile);
  const sorted = [...history].sort((a, b) =>
    a.effectiveDate.localeCompare(b.effectiveDate)
  );
  let chosen: ThresholdHistoryRow | null = null;
  for (const entry of sorted) {
    if (entry.effectiveDate <= date) {
      chosen = entry;
    } else {
      break;
    }
  }
  const target = chosen ?? sorted[0];
  return {
    runLt1Hr: target.runLt1Hr,
    runLt2Hr: target.runLt2Hr,
    runLt1PaceSec: target.runLt1PaceSec,
    runLt2PaceSec: target.runLt2PaceSec,
    bikeLt1Hr: target.bikeLt1Hr,
    bikeLt2Hr: target.bikeLt2Hr,
    bikeLt1Watts: target.bikeLt1Watts,
    bikeLt2Watts: target.bikeLt2Watts,
    swimCssSec100m: target.swimCssSec100m,
    restingHr: target.restingHr,
    maxHr: target.maxHr,
  };
}

/** Classifies a heart rate into 3-zone Seiler model: Z1 (< LT1), Z2 (LT1-LT2), Z3 (> LT2). */
export function classifyHrZone(hr: number, lt1Hr: number, lt2Hr: number): ZoneKey {
  if (hr < lt1Hr) return "Z1";
  if (hr <= lt2Hr) return "Z2";
  return "Z3";
}

/** Classifies bike power (W) into Z1 (< LT1), Z2 (LT1-LT2), Z3 (> LT2). */
export function classifyPowerZone(
  watts: number,
  lt1Watts: number,
  lt2Watts: number
): ZoneKey {
  if (watts < lt1Watts) return "Z1";
  if (watts <= lt2Watts) return "Z2";
  return "Z3";
}

/**
 * Classifies running pace (sec/km) into Z1 (slower than LT1), Z2 (between LT1 and LT2),
 * Z3 (faster than LT2). Remember: faster pace = smaller sec/km!
 */
export function classifyPaceZone(
  paceSecKm: number,
  lt1PaceSec: number,
  lt2PaceSec: number
): ZoneKey {
  if (paceSecKm > lt1PaceSec) return "Z1";
  if (paceSecKm >= lt2PaceSec) return "Z2";
  return "Z3";
}

/**
 * Jack Daniels & Gilbert VDOT estimation from a recent race performance.
 * distanceM in meters (e.g., 5000, 10000, 21097.5, 42195), timeSec in seconds.
 */
export function estimateVdotFromRace(distanceM: number, timeSec: number): number {
  if (distanceM <= 0 || timeSec <= 0) return 0;
  const timeMin = timeSec / 60;
  const velocityMPerMin = distanceM / timeMin;
  const vo2 =
    -4.6 + 0.182258 * velocityMPerMin + 0.000104 * velocityMPerMin * velocityMPerMin;
  const pctVo2Max =
    0.8 +
    0.1894393 * Math.exp(-0.012778 * timeMin) +
    0.2989558 * Math.exp(-0.1932605 * timeMin);
  return roundTo(vo2 / pctVo2Max, 1);
}

/**
 * Estimates running pace (sec/km) for a given fractional intensity of VDOT (e.g., 0.88 for LT2, 0.74 for LT1).
 */
export function paceSecKmForVdotFraction(vdot: number, fraction: number): number {
  const targetVo2 = vdot * fraction;
  // Solve 0.000104 v^2 + 0.182258 v - (4.6 + targetVo2) = 0
  const a = 0.000104;
  const b = 0.182258;
  const c = -(4.6 + targetVo2);
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return 360;
  const vMPerMin = (-b + Math.sqrt(disc)) / (2 * a);
  return Math.round((1000 / vMPerMin) * 60);
}

export function estimateRunThresholdsFromRace(
  distanceM: number,
  timeSec: number
): { vdot: number; runLt1PaceSec: number; runLt2PaceSec: number } {
  const vdot = estimateVdotFromRace(distanceM, timeSec);
  // Standard Daniels/Faude approximations: LT2 ~ 88% VO2max (T-pace), LT1 ~ 74% VO2max (upper Easy)
  const runLt2PaceSec = paceSecKmForVdotFraction(vdot, 0.88);
  const runLt1PaceSec = paceSecKmForVdotFraction(vdot, 0.74);
  return { vdot, runLt1PaceSec, runLt2PaceSec };
}

/** Inverse of LT2 (~88% VO2max) pace to VDOT when importing thresholds without a race time. */
export function estimateVdotFromLt2Pace(lt2PaceSecKm: number): number {
  if (!Number.isFinite(lt2PaceSecKm) || lt2PaceSecKm <= 120 || lt2PaceSecKm >= 600) {
    return 50;
  }
  const vMPerMin = 1000 / (lt2PaceSecKm / 60);
  const vo2 = -4.6 + 0.182258 * vMPerMin + 0.000104 * vMPerMin * vMPerMin;
  return roundTo(vo2 / 0.88, 1);
}

/** Predicts equivalent race time (seconds) for a distance (m) from a given VDOT. */
export function predictRaceTimeSec(vdot: number, distanceM: number): number {
  if (vdot <= 15 || distanceM <= 0) return 0;
  let lo = Math.max(60, (distanceM / 1000) * 140);
  let hi = Math.max(lo + 60, (distanceM / 1000) * 600);
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    const est = estimateVdotFromRace(distanceM, mid);
    if (est > vdot) lo = mid;
    else hi = mid;
  }
  return Math.round((lo + hi) / 2);
}

/** Estimates 3-zone HR thresholds (Karvonen HRR) from resting & max HR. */
export function estimateHrThresholds(restingHr: number, maxHr: number): {
  runLt1Hr: number;
  runLt2Hr: number;
  bikeLt1Hr: number;
  bikeLt2Hr: number;
} {
  const hrr = Math.max(40, maxHr - restingHr);
  const runLt1Hr = Math.round(restingHr + hrr * 0.72);
  const runLt2Hr = Math.round(restingHr + hrr * 0.86);
  return {
    runLt1Hr,
    runLt2Hr,
    bikeLt1Hr: Math.max(restingHr + 30, runLt1Hr - 6),
    bikeLt2Hr: Math.max(restingHr + 45, runLt2Hr - 6),
  };
}
