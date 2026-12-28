import type { WorkoutRow } from "@/db/schema";
import type { SportType } from "@/lib/schemas/settings";
import type {
  WorkoutAnalyticsData,
  WorkoutCurvesData,
  WorkoutStreamsData,
  ZoneKey,
} from "@/lib/schemas/workout";
import { addDays } from "@/lib/date";
import { clamp, formatPace, roundTo } from "@/lib/utils";
import { classifyPaceZone, classifyPowerZone, type ThresholdSnapshot } from "./zones";

export const BIKE_MMP_DURATIONS = [
  { sec: 5, label: "5s" },
  { sec: 15, label: "15s" },
  { sec: 30, label: "30s" },
  { sec: 60, label: "1m" },
  { sec: 120, label: "2m" },
  { sec: 300, label: "5m" },
  { sec: 600, label: "10m" },
  { sec: 1200, label: "20m" },
  { sec: 1800, label: "30m" },
  { sec: 2700, label: "45m" },
  { sec: 3600, label: "1h" },
  { sec: 5400, label: "1h30" },
  { sec: 7200, label: "2h" },
] as const;

export const RUN_PACE_DURATIONS = [
  { sec: 30, label: "30s" },
  { sec: 60, label: "1m" },
  { sec: 180, label: "3m" },
  { sec: 300, label: "5m" },
  { sec: 600, label: "10m" },
  { sec: 1200, label: "20m" },
  { sec: 1800, label: "30m" },
  { sec: 2700, label: "45m" },
  { sec: 3600, label: "1h" },
  { sec: 5400, label: "1h30" },
  { sec: 7200, label: "2h" },
] as const;

const RUN_DECAY_BUCKETS = ["0-5", "5-10", "10-15", "15-20", "20+"] as const;
const BIKE_DECAY_BUCKETS = ["0-500", "500-1000", "1000-1500", "1500+"] as const;

function minettiMult(grade: number): number {
  const g = clamp(grade, -0.35, 0.35);
  const cost =
    155.4 * g ** 5 - 30.4 * g ** 4 - 43.3 * g ** 3 + 46.3 * g ** 2 + 19.5 * g + 3.6;
  return clamp(cost / 3.6, 0.68, 3.0);
}

/** Resamples a sparse/1s stream onto a dense 1-second grid up to 6h for exact O(N) sliding windows. */
function buildDense1sArray(
  t: number[],
  values: Array<number | null>,
  minVal: number,
  maxVal: number
): Float64Array | null {
  if (t.length < 5) return null;
  const startT = t[0];
  const span = Math.min(21600, Math.round(t[t.length - 1] - startT));
  if (span < 5) return null;

  const grid = new Float64Array(span + 1);
  grid.fill(NaN);
  let validCount = 0;

  for (let i = 0; i < t.length; i++) {
    const v = values[i];
    if (typeof v !== "number" || !Number.isFinite(v) || v < minVal || v > maxVal) continue;
    const idx = Math.round(t[i] - startT);
    if (idx < 0 || idx > span) continue;
    grid[idx] = v;
    validCount += 1;
    // Fill small gaps <= 4s with previous sample
    if (i > 0) {
      const prevIdx = Math.round(t[i - 1] - startT);
      const prevVal = values[i - 1];
      if (
        idx - prevIdx > 1 &&
        idx - prevIdx <= 4 &&
        typeof prevVal === "number" &&
        prevVal >= minVal &&
        prevVal <= maxVal
      ) {
        for (let k = prevIdx + 1; k < idx; k++) {
          if (k >= 0 && k <= span) grid[k] = prevVal;
        }
      }
    }
  }
  return validCount >= 5 ? grid : null;
}

/** O(N) best rolling average over window `winSec` requiring >= 85% valid samples in window. */
function computeBestWindowAverages(
  grid: Float64Array,
  durations: readonly number[]
): Record<string, number> {
  const n = grid.length;
  const prefSum = new Float64Array(n + 1);
  const prefCnt = new Int32Array(n + 1);

  for (let i = 0; i < n; i++) {
    const v = grid[i];
    if (!Number.isNaN(v)) {
      prefSum[i + 1] = prefSum[i] + v;
      prefCnt[i + 1] = prefCnt[i] + 1;
    } else {
      prefSum[i + 1] = prefSum[i];
      prefCnt[i + 1] = prefCnt[i];
    }
  }

  const out: Record<string, number> = {};
  for (const d of durations) {
    if (d > n) continue;
    const minValid = Math.ceil(d * 0.85);
    let best = 0;
    for (let end = d; end <= n; end++) {
      const cnt = prefCnt[end] - prefCnt[end - d];
      if (cnt < minValid) continue;
      const mean = (prefSum[end] - prefSum[end - d]) / cnt;
      if (mean > best) best = mean;
    }
    if (best > 0) out[String(d)] = best;
  }
  return out;
}

/** Computes per-workout MMP/Pace curves, distribution bins, scatter points & fatigue decay buckets. */
export function computeWorkoutCurves(params: {
  sport: SportType;
  streams?: WorkoutStreamsData | null;
}): WorkoutCurvesData {
  const { sport, streams } = params;
  if (!streams || streams.t.length < 10) return {};

  if (sport === "bike") {
    const result: WorkoutCurvesData = {};
    if (streams.power) {
      const grid = buildDense1sArray(streams.t, streams.power, 0, 2200);
      if (grid) {
        const raw = computeBestWindowAverages(
          grid,
          BIKE_MMP_DURATIONS.map((d) => d.sec)
        );
        const powerCurve: Record<string, number> = {};
        for (const [k, v] of Object.entries(raw)) {
          powerCurve[k] = Math.round(v);
        }
        if (Object.keys(powerCurve).length > 0) result.powerCurve = powerCurve;
      }

      // 25 W distribution bins
      const bins: Record<string, number> = {};
      for (let i = 1; i < streams.t.length; i++) {
        const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
        const p = streams.power[i];
        if (typeof p === "number" && p >= 25 && p <= 1200) {
          const bin = Math.min(450, Math.floor(p / 25) * 25);
          bins[String(bin)] = (bins[String(bin)] ?? 0) + dt;
        }
      }
      if (Object.keys(bins).length > 0) result.powerBinsSec = bins;
    }

    // Stabilized 5-min blocks for Power vs HR scatter + kJ fatigue decay
    if (streams.power && streams.hr) {
      const blocks: NonNullable<WorkoutCurvesData["bikeBlockPoints"]> = [];
      const decay: NonNullable<WorkoutCurvesData["bikeKjDecay"]> = {};
      const startT = streams.t[0];
      let blockStart = startT;
      let pSum = 0;
      let hSum = 0;
      let cnt = 0;
      let cumKj = 0;

      for (let i = 1; i < streams.t.length; i++) {
        const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
        const p = streams.power[i];
        const h = streams.hr[i];
        if (typeof p === "number" && p >= 30 && p <= 1500) {
          cumKj += (p * dt) / 1000;
          if (typeof h === "number" && h >= 85 && h <= 220) {
            pSum += p;
            hSum += h;
            cnt += 1;
          }
        }
        if (streams.t[i] - blockStart >= 300) {
          if (cnt >= 30) {
            const avgP = pSum / cnt;
            const avgH = hSum / cnt;
            const startMin = Math.round((blockStart - startT) / 60);
            blocks.push({ startMin, powerW: Math.round(avgP), hr: Math.round(avgH) });
            const bucket =
              cumKj < 500 ? "0-500" : cumKj < 1000 ? "500-1000" : cumKj < 1500 ? "1000-1500" : "1500+";
            const cur = decay[bucket] ?? { efSum: 0, hrSum: 0, count: 0 };
            cur.efSum += avgP / avgH;
            cur.hrSum += avgH;
            cur.count += 1;
            decay[bucket] = cur;
          }
          blockStart = streams.t[i];
          pSum = 0;
          hSum = 0;
          cnt = 0;
        }
      }
      if (blocks.length > 0) result.bikeBlockPoints = blocks;
      if (Object.keys(decay).length > 0) result.bikeKjDecay = decay;
    }

    return result;
  }

  if (sport === "run") {
    const result: WorkoutCurvesData = {};
    if (streams.speed) {
      const grid = buildDense1sArray(streams.t, streams.speed, 1.0, 9.0);
      if (grid) {
        const raw = computeBestWindowAverages(
          grid,
          RUN_PACE_DURATIONS.map((d) => d.sec)
        );
        const paceCurve: Record<string, number> = {};
        for (const [k, spd] of Object.entries(raw)) {
          if (spd > 1.0) paceCurve[k] = roundTo(1000 / spd, 1);
        }
        if (Object.keys(paceCurve).length > 0) result.paceCurve = paceCurve;
      }

      // 15 s/km pace distribution bins (from 3:00/km = 180s to 7:00/km = 420s)
      const bins: Record<string, number> = {};
      for (let i = 1; i < streams.t.length; i++) {
        const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
        const spd = streams.speed[i];
        if (typeof spd === "number" && spd >= 2.0 && spd <= 7.0) {
          const paceSec = 1000 / spd;
          const clampedPace = clamp(paceSec, 180, 434);
          const bin = Math.floor(clampedPace / 15) * 15;
          bins[String(bin)] = (bins[String(bin)] ?? 0) + dt;
        }
      }
      if (Object.keys(bins).length > 0) result.paceBinsSec = bins;

      // Stabilized 1-km points (with real pace & Minetti GAP) + distance fatigue decay
      if (streams.hr) {
        const kmPts: NonNullable<WorkoutCurvesData["runKmPoints"]> = [];
        const decay: NonNullable<WorkoutCurvesData["runDistanceDecay"]> = {};
        let cumDist = 0;
        let kmDist = 0;
        let kmDur = 0;
        let kmGradedDist = 0;
        let hrSum = 0;
        let hrCnt = 0;
        let kmIndex = 1;

        for (let i = 1; i < streams.t.length; i++) {
          const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
          const spd = streams.speed[i];
          const hr = streams.hr[i];
          if (typeof spd === "number" && spd >= 1.2 && spd <= 8.5) {
            const d = spd * dt;
            let mult = 1;
            if (streams.elev && streams.elev[i] != null && streams.elev[i - 1] != null && d > 1) {
              const grade = (streams.elev[i]! - streams.elev[i - 1]!) / d;
              mult = minettiMult(grade);
            }
            cumDist += d;
            kmDist += d;
            kmGradedDist += d * mult;
            kmDur += dt;
            if (typeof hr === "number" && hr >= 85 && hr <= 225) {
              hrSum += hr;
              hrCnt += 1;
            }
          }

          if (kmDist >= 1000) {
            if (hrCnt >= 15 && kmDur >= 140 && kmDur <= 650) {
              const paceSecKm = roundTo((kmDur / kmDist) * 1000, 1);
              const gapSecKm = roundTo((kmDur / Math.max(200, kmGradedDist)) * 1000, 1);
              const avgHr = roundTo(hrSum / hrCnt, 1);
              if (paceSecKm >= 170 && paceSecKm <= 540) {
                kmPts.push({ kmIndex, paceSecKm, gapSecKm, hr: avgHr });
                const kmTotal = cumDist / 1000;
                const bucket =
                  kmTotal <= 5 ? "0-5" : kmTotal <= 10 ? "5-10" : kmTotal <= 15 ? "10-15" : kmTotal <= 20 ? "15-20" : "20+";
                const ef = ((1000 / gapSecKm) * 60) / avgHr;
                const cur = decay[bucket] ?? { efSum: 0, hrSum: 0, count: 0 };
                cur.efSum += ef;
                cur.hrSum += avgHr;
                cur.count += 1;
                decay[bucket] = cur;
              }
            }
            kmIndex += 1;
            kmDist = 0;
            kmGradedDist = 0;
            kmDur = 0;
            hrSum = 0;
            hrCnt = 0;
          }
        }

        if (kmPts.length > 0) result.runKmPoints = kmPts;
        if (Object.keys(decay).length > 0) result.runDistanceDecay = decay;
      }
    }
    return result;
  }

  return {};
}

export interface BikeMmpPoint {
  sec: number;
  label: string;
  periodW: number | null;
  periodWkg: number | null;
  periodDate: string | null;
  periodTitle: string | null;
  allTimeW: number | null;
  allTimeWkg: number | null;
  allTimeDate: string | null;
  allTimeTitle: string | null;
}

export interface BikePowerModel {
  points: BikeMmpPoint[];
  cpW: number | null;
  wPrimeKj: number | null;
  eFtpW: number | null;
}

/** Fits 2-parameter linear work-time model: Work(J) = CP * t + W' across 2m..30m efforts. */
function fitCriticalPower(mmp: Record<number, number>): { cpW: number | null; wPrimeKj: number | null } {
  const candidates = [120, 300, 600, 1200, 1800]
    .filter((d) => typeof mmp[d] === "number" && mmp[d] > 50)
    .map((t) => ({ t, work: mmp[t] * t }));
  if (candidates.length < 2) return { cpW: null, wPrimeKj: null };

  const n = candidates.length;
  const meanT = candidates.reduce((s, p) => s + p.t, 0) / n;
  const meanW = candidates.reduce((s, p) => s + p.work, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of candidates) {
    num += (p.t - meanT) * (p.work - meanW);
    den += (p.t - meanT) ** 2;
  }
  if (den <= 0) return { cpW: null, wPrimeKj: null };
  const cp = num / den;
  const wPrime = meanW - cp * meanT;
  if (cp < 60 || cp > 600) return { cpW: null, wPrimeKj: null };
  return {
    cpW: Math.round(cp),
    wPrimeKj: wPrime > 2000 && wPrime < 60000 ? roundTo(wPrime / 1000, 1) : null,
  };
}

export function aggregateBikeMmp(
  workouts: Array<{ workout: WorkoutRow; curves: WorkoutCurvesData }>,
  today: string,
  days: number,
  weightKg: number
): BikePowerModel {
  const from = addDays(today, -days);
  const periodBest: Record<number, { w: number; date: string; title: string }> = {};
  const allBest: Record<number, { w: number; date: string; title: string }> = {};

  for (const { workout, curves } of workouts) {
    if (workout.status !== "completed" || workout.sport !== "bike" || !curves.powerCurve) continue;
    const inPeriod = workout.date >= from && workout.date <= today;
    for (const { sec } of BIKE_MMP_DURATIONS) {
      const w = curves.powerCurve[String(sec)];
      if (typeof w !== "number" || w <= 0) continue;
      if (!allBest[sec] || w > allBest[sec].w) {
        allBest[sec] = { w, date: workout.date, title: workout.title };
      }
      if (inPeriod && (!periodBest[sec] || w > periodBest[sec].w)) {
        periodBest[sec] = { w, date: workout.date, title: workout.title };
      }
    }
  }

  const wKgSafe = weightKg > 35 ? weightKg : 70;
  const points: BikeMmpPoint[] = BIKE_MMP_DURATIONS.map(({ sec, label }) => {
    const pb = periodBest[sec];
    const ab = allBest[sec];
    return {
      sec,
      label,
      periodW: pb ? pb.w : null,
      periodWkg: pb ? roundTo(pb.w / wKgSafe, 2) : null,
      periodDate: pb ? pb.date : null,
      periodTitle: pb ? pb.title : null,
      allTimeW: ab ? ab.w : null,
      allTimeWkg: ab ? roundTo(ab.w / wKgSafe, 2) : null,
      allTimeDate: ab ? ab.date : null,
      allTimeTitle: ab ? ab.title : null,
    };
  });

  const periodMap: Record<number, number> = {};
  for (const [k, v] of Object.entries(periodBest)) periodMap[Number(k)] = v.w;
  const { cpW, wPrimeKj } = fitCriticalPower(periodMap);
  const mmp20 = periodBest[1200]?.w ?? allBest[1200]?.w ?? null;
  const mmp60 = periodBest[3600]?.w ?? allBest[3600]?.w ?? null;
  const eFtpW = mmp60 ?? (mmp20 ? Math.round(mmp20 * 0.95) : cpW);

  return { points, cpW, wPrimeKj, eFtpW };
}

export interface RunPaceCurvePoint {
  sec: number;
  label: string;
  periodPaceSec: number | null;
  periodSpeedKmh: number | null;
  periodDate: string | null;
  periodTitle: string | null;
  allTimePaceSec: number | null;
  allTimeSpeedKmh: number | null;
  allTimeDate: string | null;
  allTimeTitle: string | null;
}

export interface RunPaceModel {
  points: RunPaceCurvePoint[];
  csPaceSecKm: number | null;
  dPrimeM: number | null;
  predictions: Array<{ label: string; distKm: number; timeSec: number; paceSecKm: number }>;
}

/** Fits Critical Speed model: Distance(m) = CS(m/s) * t + D'(m) + durability-adjusted predictions. */
export function aggregateRunPaceCurve(
  workouts: Array<{ workout: WorkoutRow; curves: WorkoutCurvesData }>,
  today: string,
  days: number,
  avgDurabilityScore: number | null
): RunPaceModel {
  const from = addDays(today, -days);
  const periodBest: Record<number, { pace: number; date: string; title: string }> = {};
  const allBest: Record<number, { pace: number; date: string; title: string }> = {};

  for (const { workout, curves } of workouts) {
    if (workout.status !== "completed" || workout.sport !== "run" || !curves.paceCurve) continue;
    const inPeriod = workout.date >= from && workout.date <= today;
    for (const { sec } of RUN_PACE_DURATIONS) {
      const pace = curves.paceCurve[String(sec)];
      if (typeof pace !== "number" || pace < 145 || pace > 540) continue;
      if (!allBest[sec] || pace < allBest[sec].pace) {
        allBest[sec] = { pace, date: workout.date, title: workout.title };
      }
      if (inPeriod && (!periodBest[sec] || pace < periodBest[sec].pace)) {
        periodBest[sec] = { pace, date: workout.date, title: workout.title };
      }
    }
  }

  const points: RunPaceCurvePoint[] = RUN_PACE_DURATIONS.map(({ sec, label }) => {
    const pb = periodBest[sec];
    const ab = allBest[sec];
    return {
      sec,
      label,
      periodPaceSec: pb ? pb.pace : null,
      periodSpeedKmh: pb ? roundTo(3600 / pb.pace, 2) : null,
      periodDate: pb ? pb.date : null,
      periodTitle: pb ? pb.title : null,
      allTimePaceSec: ab ? ab.pace : null,
      allTimeSpeedKmh: ab ? roundTo(3600 / ab.pace, 2) : null,
      allTimeDate: ab ? ab.date : null,
      allTimeTitle: ab ? ab.title : null,
    };
  });

  // Fit CS & D' on 3m..30m sustained runs (falling back to all-time if period sparse)
  const src = Object.keys(periodBest).length >= 3 ? periodBest : allBest;
  const fitPts = [180, 300, 600, 1200, 1800]
    .filter((d) => src[d]?.pace != null)
    .map((t) => ({ t, dist: (1000 / src[t].pace) * t }));

  let csMs: number | null = null;
  let dPrimeM: number | null = null;
  if (fitPts.length >= 2) {
    const n = fitPts.length;
    const meanT = fitPts.reduce((s, p) => s + p.t, 0) / n;
    const meanD = fitPts.reduce((s, p) => s + p.dist, 0) / n;
    let num = 0;
    let den = 0;
    for (const p of fitPts) {
      num += (p.t - meanT) * (p.dist - meanD);
      den += (p.t - meanT) ** 2;
    }
    if (den > 0) {
      const slope = num / den;
      const intercept = meanD - slope * meanT;
      if (slope >= 2.2 && slope <= 6.5) {
        csMs = slope;
        dPrimeM = intercept >= 40 && intercept <= 600 ? Math.round(intercept) : null;
      }
    }
  }

  const csPaceSecKm = csMs ? roundTo(1000 / csMs, 1) : null;

  // Durability-adjusted race predictions using Riegel exponent modulated by real durability score
  const predictions: RunPaceModel["predictions"] = [];
  if (csMs) {
    // Baseline Riegel exponent 1.06; high durability (>=85) -> 1.05, lower durability (60) -> 1.085
    const durFactor =
      avgDurabilityScore != null ? clamp((82 - avgDurabilityScore) * 0.0009, -0.012, 0.03) : 0;
    const exp = 1.06 + durFactor;
    const refDistM = 10000;
    // 10k time from CS & D' or ~97% CS
    const t10k = dPrimeM != null ? (refDistM - dPrimeM) / csMs : refDistM / (csMs * 0.985);
    const races = [
      { label: "5 km", distKm: 5 },
      { label: "10 km", distKm: 10 },
      { label: "Semi", distKm: 21.097 },
      { label: "Marathon", distKm: 42.195 },
    ];
    for (const r of races) {
      const ratio = (r.distKm * 1000) / refDistM;
      const timeSec = Math.round(t10k * ratio ** exp);
      predictions.push({
        label: r.label,
        distKm: r.distKm,
        timeSec,
        paceSecKm: roundTo(timeSec / r.distKm, 1),
      });
    }
  }

  return { points, csPaceSecKm, dPrimeM, predictions };
}

export interface DistributionBin {
  key: number;
  label: string;
  minutes: number;
  zone: ZoneKey;
}

export function aggregateDistributionBins(
  workouts: Array<{ workout: WorkoutRow; curves: WorkoutCurvesData }>,
  today: string,
  days: number,
  sport: "run" | "bike",
  thresholds: ThresholdSnapshot
): DistributionBin[] {
  const from = addDays(today, -days);
  const totals: Record<number, number> = {};

  for (const { workout, curves } of workouts) {
    if (workout.status !== "completed" || workout.sport !== sport) continue;
    if (workout.date < from || workout.date > today) continue;
    const src = sport === "run" ? curves.paceBinsSec : curves.powerBinsSec;
    if (!src) continue;
    for (const [k, sec] of Object.entries(src)) {
      const key = Number(k);
      totals[key] = (totals[key] ?? 0) + sec;
    }
  }

  return Object.entries(totals)
    .map(([k, sec]) => {
      const key = Number(k);
      const mid = sport === "run" ? key + 7.5 : key + 12.5;
      const zone =
        sport === "run"
          ? classifyPaceZone(mid, thresholds.runLt1PaceSec, thresholds.runLt2PaceSec)
          : classifyPowerZone(mid, thresholds.bikeLt1Watts, thresholds.bikeLt2Watts);
      return {
        key,
        label: sport === "run" ? formatPace(key).replace(" /km", "") : `${key}W`,
        minutes: roundTo(sec / 60, 1),
        zone,
      };
    })
    .filter((b) => b.minutes >= 0.5)
    .sort((a, b) => (sport === "run" ? b.key - a.key : a.key - b.key));
}

export interface RunScatterPoint {
  kmIndex: number;
  paceSecKm: number;
  gapSecKm: number;
  hr: number;
  date: string;
  title: string;
  isRecent30d: boolean;
}

export interface BikeScatterPoint {
  startMin: number;
  powerW: number;
  hr: number;
  date: string;
  title: string;
  isRecent30d: boolean;
}

export function aggregateRunScatter(
  workouts: Array<{ workout: WorkoutRow; curves: WorkoutCurvesData }>,
  today: string,
  days: number
): RunScatterPoint[] {
  const from = addDays(today, -days);
  const recentCutoff = addDays(today, -30);
  const pts: RunScatterPoint[] = [];

  for (const { workout, curves } of workouts) {
    if (workout.status !== "completed" || workout.sport !== "run" || !curves.runKmPoints) continue;
    if (workout.date < from || workout.date > today) continue;
    const isRecent30d = workout.date >= recentCutoff;
    for (const p of curves.runKmPoints) {
      pts.push({
        ...p,
        date: workout.date,
        title: workout.title,
        isRecent30d,
      });
    }
  }
  // Cap smoothly to 450 most recent points for fast SVG scatter rendering
  return pts.slice(-450);
}

export function aggregateBikeScatter(
  workouts: Array<{ workout: WorkoutRow; curves: WorkoutCurvesData }>,
  today: string,
  days: number
): BikeScatterPoint[] {
  const from = addDays(today, -days);
  const recentCutoff = addDays(today, -30);
  const pts: BikeScatterPoint[] = [];

  for (const { workout, curves } of workouts) {
    if (workout.status !== "completed" || workout.sport !== "bike" || !curves.bikeBlockPoints) continue;
    if (workout.date < from || workout.date > today) continue;
    const isRecent30d = workout.date >= recentCutoff;
    for (const p of curves.bikeBlockPoints) {
      pts.push({
        ...p,
        date: workout.date,
        title: workout.title,
        isRecent30d,
      });
    }
  }
  return pts.slice(-450);
}

export interface FatigueDecayBucket {
  bucket: string;
  avgEf: number;
  avgHr: number;
  retentionPct: number;
  samples: number;
}

export function aggregateFatigueDecay(
  workouts: Array<{ workout: WorkoutRow; curves: WorkoutCurvesData }>,
  today: string,
  days: number,
  sport: "run" | "bike"
): FatigueDecayBucket[] {
  const from = addDays(today, -days);
  const keys = sport === "run" ? RUN_DECAY_BUCKETS : BIKE_DECAY_BUCKETS;
  const acc: Record<string, { efSum: number; hrSum: number; count: number }> = {};

  for (const { workout, curves } of workouts) {
    if (workout.status !== "completed" || workout.sport !== sport) continue;
    if (workout.date < from || workout.date > today) continue;
    const src = sport === "run" ? curves.runDistanceDecay : curves.bikeKjDecay;
    if (!src) continue;
    for (const k of keys) {
      const b = src[k];
      if (!b || b.count <= 0) continue;
      const cur = acc[k] ?? { efSum: 0, hrSum: 0, count: 0 };
      cur.efSum += b.efSum;
      cur.hrSum += b.hrSum;
      cur.count += b.count;
      acc[k] = cur;
    }
  }

  const raw = keys
    .map((k) => {
      const b = acc[k];
      if (!b || b.count === 0) return null;
      return {
        bucket: sport === "run" ? `${k} km` : `${k} kJ`,
        avgEf: roundTo(b.efSum / b.count, 2),
        avgHr: Math.round(b.hrSum / b.count),
        samples: b.count,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (raw.length === 0) return [];
  const baseEf = raw[0].avgEf || 1;
  return raw.map((r) => ({
    ...r,
    retentionPct: roundTo((r.avgEf / baseEf) * 100, 1),
  }));
}

export function parseCurvesFromAnalytics(analyticsJson: string | null | undefined): WorkoutCurvesData | null {
  if (!analyticsJson) return null;
  try {
    const parsed = JSON.parse(analyticsJson) as WorkoutAnalyticsData;
    return parsed.curves ?? null;
  } catch {
    return null;
  }
}
