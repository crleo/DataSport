import { diffDays, todayIso } from "@/lib/date";
import {
  estimateHrThresholds,
  estimateRunThresholdsFromRace,
  paceSecKmForVdotFraction,
  predictRaceTimeSec,
} from "@/lib/physiology/zones";
import { roundTo } from "@/lib/utils";

export type ActivityWindow = "90d" | "180d" | "365d" | "all";

export interface ActivityPerfSummary {
  id: string;
  date: string;
  sport: "run" | "bike" | "swim" | "strength" | "mobility" | "other";
  title: string;
  durationSec: number | null;
  distanceM: number | null;
  avgPaceSecKm: number | null;
  avgPowerW: number | null;
  normalizedPowerW: number | null;
  avgHr: number | null;
  maxHr: number | null;
}

export interface RaceTimePredictions {
  vdot: number;
  vmaKmh: number;
  vmaPaceSec: number;
  runLt1PaceSec: number;
  runLt2PaceSec: number;
  easyPaceRangeSec: [number, number];
  d5kSec: number;
  d10kSec: number;
  d15kSec: number;
  dHalfSec: number;
  dMarathonSec: number;
}

export interface DetectedRunEstimate {
  predictions: RaceTimePredictions;
  sourceTitle: string;
  sourceDate: string;
  sourceDistanceKm: number;
  sourceDurationSec: number;
  bestByBand: Array<{
    label: string;
    paceSecKm: number;
    durationSec: number;
    distanceKm: number;
    date: string;
    title: string;
  }>;
}

export interface DetectedBikeEstimate {
  ftpWatts: number;
  lt1Watts: number;
  wPerKg: number | null;
  sourceTitle: string;
  sourceDate: string;
  sourceDetail: string;
}

export interface DetectedSwimEstimate {
  cssSec100m: number;
  sourceTitle: string;
  sourceDate: string;
  sourceDetail: string;
}

export interface DetectedHrEstimate {
  observedMaxHr: number | null;
  latestRestingHr: number | null;
  runLt1Hr: number;
  runLt2Hr: number;
  bikeLt1Hr: number;
  bikeLt2Hr: number;
}

export interface AutoPerformanceAnalysis {
  window: ActivityWindow;
  scannedCount: number;
  run: DetectedRunEstimate | null;
  bike: DetectedBikeEstimate | null;
  swim: DetectedSwimEstimate | null;
  hr: DetectedHrEstimate | null;
}

/** Builds full running predictions & practical paces from a VDOT score. */
export function buildRunPredictionsFromVdot(vdot: number): RaceTimePredictions {
  const safeVdot = Math.min(85, Math.max(20, roundTo(vdot, 1)));
  const runLt2PaceSec = paceSecKmForVdotFraction(safeVdot, 0.88);
  const runLt1PaceSec = paceSecKmForVdotFraction(safeVdot, 0.74);
  const vmaPaceSec = paceSecKmForVdotFraction(safeVdot, 1.0);
  const vmaKmh = roundTo(3600 / Math.max(120, vmaPaceSec), 1);
  const easyFast = paceSecKmForVdotFraction(safeVdot, 0.72);
  const easySlow = paceSecKmForVdotFraction(safeVdot, 0.63);
  return {
    vdot: safeVdot,
    vmaKmh,
    vmaPaceSec,
    runLt1PaceSec,
    runLt2PaceSec,
    easyPaceRangeSec: [easyFast, easySlow],
    d5kSec: predictRaceTimeSec(safeVdot, 5000),
    d10kSec: predictRaceTimeSec(safeVdot, 10000),
    d15kSec: predictRaceTimeSec(safeVdot, 15000),
    dHalfSec: predictRaceTimeSec(safeVdot, 21098),
    dMarathonSec: predictRaceTimeSec(safeVdot, 42195),
  };
}

/** Estimates running thresholds & race time predictions from a single PR (distance in m, time in sec). */
export function estimateRunFromRecord(
  distanceM: number,
  timeSec: number
): RaceTimePredictions | null {
  if (distanceM < 1000 || timeSec < 150) return null;
  const est = estimateRunThresholdsFromRace(distanceM, timeSec);
  if (!Number.isFinite(est.vdot) || est.vdot < 20 || est.vdot > 85) return null;
  return buildRunPredictionsFromVdot(est.vdot);
}

/** Estimates bike LT1 & LT2 (FTP) from a 20-min test power or direct FTP. */
export function estimateBikeFromTest(params: {
  mode: "test20" | "ftp60";
  watts: number;
  weightKg?: number | null;
}): { ftpWatts: number; lt1Watts: number; wPerKg: number | null } | null {
  if (!Number.isFinite(params.watts) || params.watts < 60 || params.watts > 700) {
    return null;
  }
  const ftpWatts = Math.round(
    params.mode === "test20" ? params.watts * 0.95 : params.watts
  );
  const lt1Watts = Math.round(ftpWatts * 0.75);
  const wPerKg =
    params.weightKg && params.weightKg > 30
      ? roundTo(ftpWatts / params.weightKg, 2)
      : null;
  return { ftpWatts, lt1Watts, wPerKg };
}

/**
 * Estimates swim CSS (sec / 100m) either from classic 400m + 200m test:
 * CSS = (T400 - T200) / 2, or from a single 400m/1000m time trial.
 */
export function estimateSwimCss(params: {
  mode: "css400_200" | "single";
  t400Sec?: number;
  t200Sec?: number;
  distanceM?: number;
  timeSec?: number;
}): number | null {
  if (params.mode === "css400_200") {
    const t400 = params.t400Sec ?? 0;
    const t200 = params.t200Sec ?? 0;
    if (t400 <= t200 || t200 < 90 || t400 < 200) return null;
    const css = Math.round((t400 - t200) / 2);
    return css >= 60 && css <= 240 ? css : null;
  }
  const dist = params.distanceM ?? 0;
  const time = params.timeSec ?? 0;
  if (dist < 200 || time < 100) return null;
  const rawPer100 = (time / dist) * 100;
  // 400m TT is ~4% faster than CSS; 1000m-1500m TT is ~CSS
  const factor = dist <= 500 ? 1.04 : dist <= 800 ? 1.02 : 1.0;
  const css = Math.round(rawPer100 * factor);
  return css >= 60 && css <= 240 ? css : null;
}

function isWithinWindow(date: string, window: ActivityWindow, refToday: string): boolean {
  if (window === "all") return true;
  const limit = window === "90d" ? 90 : window === "180d" ? 180 : 365;
  return diffDays(date, refToday) <= limit;
}

/** Scans past completed activities to estimate Run, Bike, Swim and HR thresholds. */
export function analyzePastActivitiesForThresholds(params: {
  activities: ActivityPerfSummary[];
  window: ActivityWindow;
  weightKg?: number | null;
  latestRestingHr?: number | null;
  fallbackRestingHr?: number;
  fallbackMaxHr?: number;
  refToday?: string;
}): AutoPerformanceAnalysis {
  const refToday = params.refToday ?? todayIso();
  const filtered = params.activities.filter((a) =>
    isWithinWindow(a.date, params.window, refToday)
  );

  // 1. Run detection (>= 3 km)
  let bestVdot = 0;
  let bestRun: ActivityPerfSummary | null = null;
  const runBands: Array<{ label: string; minM: number; maxM: number }> = [
    { label: "5 km", minM: 4700, maxM: 6500 },
    { label: "10 km", minM: 9500, maxM: 12500 },
    { label: "Semi", minM: 20200, maxM: 23000 },
    { label: "Marathon", minM: 41000, maxM: 45000 },
  ];
  const bestByBand: DetectedRunEstimate["bestByBand"] = [];

  for (const w of filtered) {
    if (w.sport !== "run" || !w.distanceM || !w.durationSec) continue;
    if (w.distanceM < 3000 || w.durationSec < 540) continue;
    const pace = w.durationSec / (w.distanceM / 1000);
    if (pace < 155 || pace > 540) continue;
    const est = estimateRunThresholdsFromRace(w.distanceM, w.durationSec);
    if (Number.isFinite(est.vdot) && est.vdot > bestVdot && est.vdot <= 85) {
      bestVdot = est.vdot;
      bestRun = w;
    }
  }

  for (const band of runBands) {
    let bestInBand: ActivityPerfSummary | null = null;
    let bestPace = Infinity;
    for (const w of filtered) {
      if (
        w.sport !== "run" ||
        !w.distanceM ||
        !w.durationSec ||
        w.distanceM < band.minM ||
        w.distanceM > band.maxM
      ) {
        continue;
      }
      const pace = w.durationSec / (w.distanceM / 1000);
      if (pace >= 155 && pace < bestPace) {
        bestPace = pace;
        bestInBand = w;
      }
    }
    if (bestInBand && bestInBand.distanceM && bestInBand.durationSec) {
      bestByBand.push({
        label: band.label,
        paceSecKm: Math.round(bestPace),
        durationSec: bestInBand.durationSec,
        distanceKm: roundTo(bestInBand.distanceM / 1000, 1),
        date: bestInBand.date,
        title: bestInBand.title,
      });
    }
  }

  const run: DetectedRunEstimate | null =
    bestRun && bestVdot >= 20 && bestRun.distanceM && bestRun.durationSec
      ? {
          predictions: buildRunPredictionsFromVdot(bestVdot),
          sourceTitle: bestRun.title,
          sourceDate: bestRun.date,
          sourceDistanceKm: roundTo(bestRun.distanceM / 1000, 1),
          sourceDurationSec: bestRun.durationSec,
          bestByBand,
        }
      : null;

  // 2. Bike detection (>= 20 min NP/AvgW)
  let bestFtp = 0;
  let bestBikeSource: { title: string; date: string; detail: string } | null = null;
  for (const w of filtered) {
    if (w.sport !== "bike" || !w.durationSec || w.durationSec < 1200) continue;
    const pwr = w.normalizedPowerW ?? w.avgPowerW ?? 0;
    if (pwr < 80 || pwr > 650) continue;
    const implied = w.durationSec >= 3600 ? Math.round(pwr) : Math.round(pwr * 0.95);
    if (implied > bestFtp) {
      bestFtp = implied;
      bestBikeSource = {
        title: w.title,
        date: w.date,
        detail:
          w.durationSec >= 3600
            ? `${Math.round(pwr)} W sur ${Math.round(w.durationSec / 60)} min`
            : `95 % de ${Math.round(pwr)} W (${Math.round(w.durationSec / 60)} min)`,
      };
    }
  }
  const bike: DetectedBikeEstimate | null =
    bestFtp >= 80 && bestBikeSource
      ? {
          ftpWatts: bestFtp,
          lt1Watts: Math.round(bestFtp * 0.75),
          wPerKg:
            params.weightKg && params.weightKg > 30
              ? roundTo(bestFtp / params.weightKg, 2)
              : null,
          sourceTitle: bestBikeSource.title,
          sourceDate: bestBikeSource.date,
          sourceDetail: bestBikeSource.detail,
        }
      : null;

  // 3. Swim detection (>= 400 m)
  let bestCss = Infinity;
  let bestSwimSource: { title: string; date: string; detail: string } | null = null;
  for (const w of filtered) {
    if (w.sport !== "swim" || !w.distanceM || !w.durationSec || w.distanceM < 400) continue;
    const estCss = estimateSwimCss({
      mode: "single",
      distanceM: w.distanceM,
      timeSec: w.durationSec,
    });
    if (estCss && estCss < bestCss) {
      bestCss = estCss;
      bestSwimSource = {
        title: w.title,
        date: w.date,
        detail: `${Math.round(w.distanceM)} m en ${Math.round(w.durationSec / 60)} min`,
      };
    }
  }
  const swim: DetectedSwimEstimate | null =
    Number.isFinite(bestCss) && bestSwimSource
      ? {
          cssSec100m: bestCss,
          sourceTitle: bestSwimSource.title,
          sourceDate: bestSwimSource.date,
          sourceDetail: bestSwimSource.detail,
        }
      : null;

  // 4. HR detection
  let observedMaxHr = 0;
  for (const w of filtered) {
    if (w.maxHr && w.maxHr >= 145 && w.maxHr <= 220 && w.maxHr > observedMaxHr) {
      observedMaxHr = Math.round(w.maxHr);
    }
  }
  const resting = params.latestRestingHr ?? params.fallbackRestingHr ?? null;
  const maxForEst = observedMaxHr || params.fallbackMaxHr || 0;
  const hr: DetectedHrEstimate | null =
    resting && maxForEst > resting + 40
      ? {
          observedMaxHr: observedMaxHr || null,
          latestRestingHr: params.latestRestingHr ?? null,
          ...estimateHrThresholds(resting, maxForEst),
        }
      : null;

  return {
    window: params.window,
    scannedCount: filtered.length,
    run,
    bike,
    swim,
    hr,
  };
}
