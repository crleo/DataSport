import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutLapData, WorkoutStreamsData } from "@/lib/schemas/workout";
import type { ThresholdSnapshot } from "@/lib/physiology/zones";
import { normalizeRunCadenceSpm, deriveStrideStreamM } from "@/lib/physiology/biomechanics";
import { clamp, roundTo } from "@/lib/utils";

export type IntervalKind = "warmup" | "work" | "recovery" | "cooldown" | "steady";

export interface DetectedInterval extends WorkoutLapData {
  kind: IntervalKind;
  endSec: number;
  label: string;
}

export interface AutoIntervalResult {
  intervals: DetectedInterval[];
  hasStructuredEfforts: boolean;
  workSummary: {
    count: number;
    totalDurationSec: number;
    totalDistanceM: number;
    avgPaceSecKm: number | null;
    avgPowerW: number | null;
    avgHr: number | null;
  } | null;
}

function avgValid(arr: Array<number | null | undefined>, min = -Infinity, max = Infinity): number | null {
  let sum = 0;
  let count = 0;
  for (const v of arr) {
    if (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max) {
      sum += v;
      count += 1;
    }
  }
  return count > 0 ? sum / count : null;
}

function buildSegmentStats(
  streams: WorkoutStreamsData,
  sport: SportType,
  strideValues: Array<number | null>,
  startIdx: number,
  endIdx: number,
  index: number,
  distOverrideM?: number
): WorkoutLapData {
  const sIdx = clamp(startIdx, 0, Math.max(0, streams.t.length - 1));
  const eIdx = clamp(endIdx, sIdx, Math.max(0, streams.t.length - 1));
  const startSec = streams.t[sIdx] ?? 0;
  const endSec = streams.t[eIdx] ?? startSec;
  const dur = Math.max(1, endSec - startSec);

  let segDist = distOverrideM ?? 0;
  if (distOverrideM == null) {
    for (let i = sIdx + 1; i <= eIdx; i++) {
      const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
      const spd = streams.speed?.[i] ?? streams.speed?.[i - 1] ?? 0;
      if (spd > 0 && spd < 25) segDist += spd * dt;
    }
  }

  const hrs = streams.hr?.slice(sIdx, eIdx + 1) ?? [];
  const pows = streams.power?.slice(sIdx, eIdx + 1) ?? [];
  const cads = (streams.cadence?.slice(sIdx, eIdx + 1) ?? []).map((c) =>
    sport === "run" ? normalizeRunCadenceSpm(c) : c
  );
  const strides = strideValues.slice(sIdx, eIdx + 1);
  const oscs = streams.verticalOscCm?.slice(sIdx, eIdx + 1) ?? [];
  const vrs = streams.verticalRatioPct?.slice(sIdx, eIdx + 1) ?? [];
  const gcts = streams.gctMs?.slice(sIdx, eIdx + 1) ?? [];
  const elevs = streams.elev?.slice(sIdx, eIdx + 1) ?? [];

  let elevGain = 0;
  let lastEle: number | null = null;
  for (const e of elevs) {
    if (typeof e !== "number" || !Number.isFinite(e)) continue;
    if (lastEle != null) {
      const diff = e - lastEle;
      if (diff >= 1.5) {
        elevGain += diff;
        lastEle = e;
      } else if (diff <= -1.5) {
        lastEle = e;
      }
    } else {
      lastEle = e;
    }
  }

  const validHr = hrs.filter((v): v is number => typeof v === "number" && v > 50);
  const avgHr =
    validHr.length > 0 ? roundTo(validHr.reduce((a, b) => a + b, 0) / validHr.length, 0) : null;
  const maxHr = validHr.length > 0 ? Math.max(...validHr) : null;
  const avgPowerW = avgValid(pows, 10, 1500);
  const avgCad = avgValid(cads, 30, 240);
  const avgStride = avgValid(strides, 0.45, 2.6);
  const avgOsc = avgValid(oscs, 2, 22);
  const avgVr = avgValid(vrs, 2, 20);
  const avgGct = avgValid(gcts, 110, 450);

  return {
    index,
    startSec,
    durationSec: Math.round(dur),
    distanceM: segDist > 0 ? Math.round(segDist) : null,
    avgHr,
    maxHr,
    avgPaceSecKm: segDist > 40 ? roundTo((dur / segDist) * 1000, 1) : null,
    avgPowerW: avgPowerW != null ? Math.round(avgPowerW) : null,
    avgCadence: avgCad != null ? roundTo(avgCad, 1) : null,
    avgStrideLengthM: avgStride != null ? roundTo(avgStride, 2) : null,
    avgVerticalOscCm: avgOsc != null ? roundTo(avgOsc, 1) : null,
    avgVerticalRatioPct: avgVr != null ? roundTo(avgVr, 1) : null,
    avgGctMs: avgGct != null ? Math.round(avgGct) : null,
    elevationGainM: elevGain > 0 ? Math.round(elevGain) : null,
  };
}

/** Splits a session by an arbitrary distance step (e.g. 400m, 500m, 1000m, 2000m, 5000m, 10000m). */
export function computeDistanceSplits(
  streams: WorkoutStreamsData | null | undefined,
  sport: SportType,
  targetDistanceM: number
): WorkoutLapData[] {
  if (!streams || !streams.speed || streams.t.length < 5 || targetDistanceM < 100) return [];
  const strideDerived = deriveStrideStreamM(streams, sport);
  const splits: WorkoutLapData[] = [];
  let segDist = 0;
  let segStartIdx = 0;

  for (let i = 1; i < streams.t.length; i++) {
    const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
    const spd = streams.speed[i] ?? streams.speed[i - 1] ?? 0;
    if (spd > 0 && spd < 25) segDist += spd * dt;

    if (segDist >= targetDistanceM) {
      splits.push(
        buildSegmentStats(streams, sport, strideDerived.values, segStartIdx, i, splits.length + 1, segDist)
      );
      segDist = 0;
      segStartIdx = i;
    }
  }

  if (segDist >= Math.max(80, targetDistanceM * 0.2)) {
    splits.push(
      buildSegmentStats(
        streams,
        sport,
        strideDerived.values,
        segStartIdx,
        streams.t.length - 1,
        splits.length + 1,
        segDist
      )
    );
  }
  return splits;
}

/** Splits a session by an arbitrary time step (e.g. 60s, 300s, 600s, 900s, 1800s). */
export function computeDurationSplits(
  streams: WorkoutStreamsData | null | undefined,
  sport: SportType,
  targetDurationSec: number
): WorkoutLapData[] {
  if (!streams || streams.t.length < 5 || targetDurationSec < 30) return [];
  const strideDerived = deriveStrideStreamM(streams, sport);
  const splits: WorkoutLapData[] = [];
  let segStartIdx = 0;
  let segStartSec = streams.t[0] ?? 0;

  for (let i = 1; i < streams.t.length; i++) {
    if (streams.t[i] - segStartSec >= targetDurationSec) {
      splits.push(
        buildSegmentStats(streams, sport, strideDerived.values, segStartIdx, i, splits.length + 1)
      );
      segStartIdx = i;
      segStartSec = streams.t[i];
    }
  }

  const lastT = streams.t[streams.t.length - 1] ?? segStartSec;
  if (lastT - segStartSec >= Math.max(20, targetDurationSec * 0.2)) {
    splits.push(
      buildSegmentStats(
        streams,
        sport,
        strideDerived.values,
        segStartIdx,
        streams.t.length - 1,
        splits.length + 1
      )
    );
  }
  return splits;
}

function rollingMeanTimeWindow(t: number[], values: Array<number | null>, windowSec: number): Array<number | null> {
  const n = t.length;
  const out: Array<number | null> = new Array(n).fill(null);
  let left = 0;
  let sum = 0;
  let count = 0;

  for (let right = 0; right < n; right++) {
    const v = values[right];
    if (typeof v === "number" && Number.isFinite(v)) {
      sum += v;
      count += 1;
    }
    while (left < right && t[right] - t[left] > windowSec) {
      const lv = values[left];
      if (typeof lv === "number" && Number.isFinite(lv)) {
        sum -= lv;
        count -= 1;
      }
      left += 1;
    }
    out[right] = count > 0 ? sum / count : null;
  }
  return out;
}

/**
 * Strava / Intervals.icu-inspired automatic interval detector.
 * Identifies structured work efforts vs warmup, recovery, and cooldown blocks from speed/power/HR.
 */
export function detectAutoIntervals(
  streams: WorkoutStreamsData | null | undefined,
  sport: SportType,
  thresholds?: ThresholdSnapshot | null
): AutoIntervalResult {
  if (!streams || streams.t.length < 30) {
    return { intervals: [], hasStructuredEfforts: false, workSummary: null };
  }

  const t = streams.t;
  const usePower =
    sport === "bike" &&
    Boolean(streams.power?.some((v) => typeof v === "number" && v > 40));
  const useSpeed =
    !usePower &&
    Boolean(streams.speed?.some((v) => typeof v === "number" && v > 1.0));
  const useHr =
    !usePower &&
    !useSpeed &&
    Boolean(streams.hr?.some((v) => typeof v === "number" && v > 90));

  if (!usePower && !useSpeed && !useHr) {
    return { intervals: [], hasStructuredEfforts: false, workSummary: null };
  }

  const rawSignal = usePower
    ? streams.power!
    : useSpeed
      ? streams.speed!
      : streams.hr!;

  const smoothed = rollingMeanTimeWindow(t, rawSignal, 12);
  const validVals = smoothed
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);

  if (validVals.length < 20) {
    return { intervals: [], hasStructuredEfforts: false, workSummary: null };
  }

  const p25 = validVals[Math.floor(validVals.length * 0.25)];
  const p50 = validVals[Math.floor(validVals.length * 0.5)];
  const p85 = validVals[Math.floor(validVals.length * 0.85)];
  const spreadRatio = p50 > 0 ? (p85 - p25) / p50 : 0;

  // Threshold for "work" effort: blend athlete's LT1/LT2 threshold with session contrast
  let highCut = p50 + (p85 - p50) * 0.52;
  if (usePower && thresholds?.bikeLt1Watts) {
    highCut = Math.max(highCut, thresholds.bikeLt1Watts * 0.96);
  } else if (useSpeed && sport === "run" && thresholds?.runLt1PaceSec) {
    const lt1Speed = 1000 / thresholds.runLt1PaceSec;
    highCut = Math.max(highCut, lt1Speed * 0.97);
  } else if (useHr && thresholds?.runLt1Hr) {
    const lt1Hr = sport === "bike" ? thresholds.bikeLt1Hr : thresholds.runLt1Hr;
    highCut = Math.max(highCut, lt1Hr);
  }
  const lowCut = highCut * 0.94; // hysteresis to avoid chatter

  // Require real bimodal/interval contrast (avoid chopping a steady Z1 jog)
  const minContrast = usePower ? 0.22 : useSpeed ? 0.14 : 0.08;
  const strideDerived = deriveStrideStreamM(streams, sport);

  if (spreadRatio < minContrast) {
    const single = buildSegmentStats(streams, sport, strideDerived.values, 0, t.length - 1, 1);
    return {
      intervals: [
        {
          ...single,
          kind: "steady",
          endSec: t[t.length - 1] ?? single.durationSec,
          label: "Allure continue",
        },
      ],
      hasStructuredEfforts: false,
      workSummary: null,
    };
  }

  // Binary state machine with hysteresis
  const states: Array<"work" | "easy"> = new Array(t.length).fill("easy");
  let curState: "work" | "easy" = "easy";
  for (let i = 0; i < t.length; i++) {
    const v = smoothed[i];
    if (v == null) {
      states[i] = curState;
      continue;
    }
    if (curState === "easy" && v >= highCut) curState = "work";
    else if (curState === "work" && v <= lowCut) curState = "easy";
    states[i] = curState;
  }

  // Group contiguous runs
  type RawSeg = { state: "work" | "easy"; startIdx: number; endIdx: number };
  let segs: RawSeg[] = [];
  let sIdx = 0;
  for (let i = 1; i < states.length; i++) {
    if (states[i] !== states[sIdx]) {
      segs.push({ state: states[sIdx], startIdx: sIdx, endIdx: i - 1 });
      sIdx = i;
    }
  }
  segs.push({ state: states[sIdx], startIdx: sIdx, endIdx: states.length - 1 });

  // Absorb tiny glitches (< 18s for work, < 15s for easy)
  const absorbShort = (list: RawSeg[]): RawSeg[] => {
    const merged: RawSeg[] = [];
    for (const seg of list) {
      const dur = (t[seg.endIdx] ?? 0) - (t[seg.startIdx] ?? 0);
      const minDur = seg.state === "work" ? 18 : 15;
      if (dur < minDur && merged.length > 0) {
        merged[merged.length - 1].endIdx = seg.endIdx;
      } else if (merged.length > 0 && merged[merged.length - 1].state === seg.state) {
        merged[merged.length - 1].endIdx = seg.endIdx;
      } else {
        merged.push({ ...seg });
      }
    }
    return merged;
  };
  segs = absorbShort(absorbShort(segs));

  const workSegs = segs.filter((s) => s.state === "work");
  if (workSegs.length === 0 || (workSegs.length === 1 && segs.length === 1)) {
    const single = buildSegmentStats(streams, sport, strideDerived.values, 0, t.length - 1, 1);
    return {
      intervals: [
        {
          ...single,
          kind: "steady",
          endSec: t[t.length - 1] ?? single.durationSec,
          label: "Allure continue",
        },
      ],
      hasStructuredEfforts: false,
      workSummary: null,
    };
  }

  let workCounter = 0;
  let recCounter = 0;
  const intervals: DetectedInterval[] = segs.map((seg, i) => {
    const stats = buildSegmentStats(streams, sport, strideDerived.values, seg.startIdx, seg.endIdx, i + 1);
    const endSec = t[seg.endIdx] ?? stats.startSec + stats.durationSec;
    let kind: IntervalKind;
    let label: string;
    if (seg.state === "work") {
      workCounter += 1;
      kind = "work";
      label = `Effort #${workCounter}`;
    } else if (i === 0) {
      kind = "warmup";
      label = "Échauffement";
    } else if (i === segs.length - 1) {
      kind = "cooldown";
      label = "Retour au calme";
    } else {
      recCounter += 1;
      kind = "recovery";
      label = `Récup #${recCounter}`;
    }
    return { ...stats, kind, endSec, label };
  });

  const works = intervals.filter((iv) => iv.kind === "work");
  const totalDurationSec = works.reduce((s, w) => s + w.durationSec, 0);
  const totalDistanceM = works.reduce((s, w) => s + (w.distanceM ?? 0), 0);
  const avgPaceSecKm =
    totalDistanceM > 50 ? roundTo((totalDurationSec / totalDistanceM) * 1000, 1) : null;
  const powVals = works.map((w) => w.avgPowerW).filter((v): v is number => v != null);
  const hrVals = works.map((w) => w.avgHr).filter((v): v is number => v != null);

  return {
    intervals,
    hasStructuredEfforts: works.length >= 2 || (works.length === 1 && intervals.length >= 2),
    workSummary: {
      count: works.length,
      totalDurationSec,
      totalDistanceM,
      avgPaceSecKm,
      avgPowerW: powVals.length ? Math.round(powVals.reduce((a, b) => a + b, 0) / powVals.length) : null,
      avgHr: hrVals.length ? Math.round(hrVals.reduce((a, b) => a + b, 0) / hrVals.length) : null,
    },
  };
}
