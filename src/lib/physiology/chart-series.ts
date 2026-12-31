import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import { normalizeRunCadenceSpm } from "@/lib/physiology/biomechanics";
import { computeGapStream } from "@/lib/physiology/metrics";
import { clamp, roundTo } from "@/lib/utils";

export type SmoothingWindowSec = 1 | 5 | 15 | 30;

export interface SessionChartPoint {
  tSec: number;
  min: number;
  hr: number | null;
  pace: number | null;
  gap: number | null;
  power: number | null;
  cadence: number | null;
  stride: number | null;
  vr: number | null;
  gct: number | null;
  elev: number | null;
}

export interface SelectionSummary {
  startSec: number;
  endSec: number;
  durationSec: number;
  distanceM: number;
  avgPaceSecKm: number | null;
  avgGapSecKm: number | null;
  avgPowerW: number | null;
  avgHr: number | null;
  elevGainM: number;
  pointCount: number;
}

function smoothByTimeWindow(
  t: number[],
  values: Array<number | null> | undefined,
  winSec: number
): Array<number | null> {
  if (!values || values.length === 0) return [];
  if (winSec <= 1) return values;
  const n = Math.min(t.length, values.length);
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
    while (left < right && t[right] - t[left] > winSec) {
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

function avgSlice(arr: Array<number | null> | undefined, from: number, to: number): number | null {
  if (!arr) return null;
  let sum = 0;
  let count = 0;
  for (let i = from; i <= to; i++) {
    const v = arr[i];
    if (typeof v === "number" && Number.isFinite(v)) {
      sum += v;
      count += 1;
    }
  }
  return count > 0 ? sum / count : null;
}

/**
 * Builds high-resolution bin-averaged chart series (up to `maxPoints`, default 900;
 * 100% native 1s resolution when zoomed to <= maxPoints samples).
 */
export function buildHighResChartSeries(params: {
  streams: WorkoutStreamsData | null;
  sport: SportType;
  smoothingSec: SmoothingWindowSec;
  zoomRange?: { startSec: number; endSec: number } | null;
  maxPoints?: number;
}): {
  points: SessionChartPoint[];
  selectionSummary: SelectionSummary | null;
  isNative1s: boolean;
} {
  const { streams, sport, smoothingSec, zoomRange = null, maxPoints = 900 } = params;
  if (!streams || streams.t.length < 2) {
    return { points: [], selectionSummary: null, isNative1s: false };
  }

  const t = streams.t;
  const n = t.length;

  // Compute raw pace/GAP streams cleanly
  const cleanPace = streams.pace?.map((p) => (p != null && p >= 140 && p <= 720 ? p : null));
  const gapRaw =
    sport === "run" && streams.speed
      ? computeGapStream(streams.speed, streams.elev, t).gapSecKm
      : undefined;
  const cleanGap = gapRaw?.map((p) => (p != null && p >= 140 && p <= 720 ? p : null));
  const cleanCad = streams.cadence?.map((c) =>
    sport === "run" ? normalizeRunCadenceSpm(c) : c ?? null
  );

  // Smooth before slicing/binning so window edges stay accurate
  const hrS = smoothByTimeWindow(t, streams.hr, smoothingSec);
  const paceS = smoothByTimeWindow(t, cleanPace, smoothingSec);
  const gapS = smoothByTimeWindow(t, cleanGap, smoothingSec);
  const powerS = smoothByTimeWindow(t, streams.power, smoothingSec);
  const cadS = smoothByTimeWindow(t, cleanCad, smoothingSec);
  const strideS = smoothByTimeWindow(t, streams.strideLengthM, smoothingSec);
  const vrS = smoothByTimeWindow(t, streams.verticalRatioPct, smoothingSec);
  const gctS = smoothByTimeWindow(t, streams.gctMs, smoothingSec);
  const elevS = streams.elev ?? [];

  // Determine index slice for zoomRange
  let startIdx = 0;
  let endIdx = n - 1;
  if (zoomRange) {
    while (startIdx < n - 1 && t[startIdx] < zoomRange.startSec) startIdx += 1;
    while (endIdx > startIdx && t[endIdx] > zoomRange.endSec) endIdx -= 1;
  }

  const sliceLen = endIdx - startIdx + 1;
  if (sliceLen < 2) {
    return { points: [], selectionSummary: null, isNative1s: false };
  }

  const isNative1s = sliceLen <= maxPoints;
  const points: SessionChartPoint[] = [];

  if (isNative1s) {
    for (let i = startIdx; i <= endIdx; i++) {
      points.push({
        tSec: t[i],
        min: roundTo(t[i] / 60, 2),
        hr: hrS[i] != null ? Math.round(hrS[i]!) : null,
        pace: paceS[i] != null ? Math.round(paceS[i]!) : null,
        gap: gapS[i] != null ? Math.round(gapS[i]!) : null,
        power: powerS[i] != null ? Math.round(powerS[i]!) : null,
        cadence: cadS[i] != null ? roundTo(cadS[i]!, 1) : null,
        stride: strideS[i] != null ? roundTo(strideS[i]!, 2) : null,
        vr: vrS[i] != null ? roundTo(vrS[i]!, 1) : null,
        gct: gctS[i] != null ? Math.round(gctS[i]!) : null,
        elev: elevS[i] != null ? roundTo(elevS[i]!, 1) : null,
      });
    }
  } else {
    const binSize = sliceLen / maxPoints;
    for (let b = 0; b < maxPoints; b++) {
      const from = startIdx + Math.floor(b * binSize);
      const to = Math.min(endIdx, startIdx + Math.max(Math.floor((b + 1) * binSize) - 1, Math.floor(b * binSize)));
      const midIdx = Math.floor((from + to) / 2);
      const hr = avgSlice(hrS, from, to);
      const pace = avgSlice(paceS, from, to);
      const gap = avgSlice(gapS, from, to);
      const power = avgSlice(powerS, from, to);
      const cad = avgSlice(cadS, from, to);
      const stride = avgSlice(strideS, from, to);
      const vr = avgSlice(vrS, from, to);
      const gct = avgSlice(gctS, from, to);
      const elev = avgSlice(elevS, from, to);

      points.push({
        tSec: t[midIdx],
        min: roundTo(t[midIdx] / 60, 2),
        hr: hr != null ? Math.round(hr) : null,
        pace: pace != null ? Math.round(pace) : null,
        gap: gap != null ? Math.round(gap) : null,
        power: power != null ? Math.round(power) : null,
        cadence: cad != null ? roundTo(cad, 1) : null,
        stride: stride != null ? roundTo(stride, 2) : null,
        vr: vr != null ? roundTo(vr, 1) : null,
        gct: gct != null ? Math.round(gct) : null,
        elev: elev != null ? roundTo(elev, 1) : null,
      });
    }
  }

  // Compute selection summary when zoomed
  let selectionSummary: SelectionSummary | null = null;
  if (zoomRange) {
    let distM = 0;
    let elevGainM = 0;
    let lastEle: number | null = null;
    for (let i = startIdx + 1; i <= endIdx; i++) {
      const dt = clamp(t[i] - t[i - 1], 0, 15);
      const spd = streams.speed?.[i] ?? streams.speed?.[i - 1] ?? 0;
      if (spd > 0 && spd < 25) distM += spd * dt;
      const e = streams.elev?.[i];
      if (typeof e === "number" && Number.isFinite(e)) {
        if (lastEle != null) {
          const d = e - lastEle;
          if (d >= 1.5) {
            elevGainM += d;
            lastEle = e;
          } else if (d <= -1.5) {
            lastEle = e;
          }
        } else {
          lastEle = e;
        }
      }
    }
    const durationSec = Math.max(1, t[endIdx] - t[startIdx]);
    const avgHr = avgSlice(streams.hr, startIdx, endIdx);
    const avgPowerW = avgSlice(streams.power, startIdx, endIdx);
    const avgGap = avgSlice(cleanGap, startIdx, endIdx);

    selectionSummary = {
      startSec: t[startIdx],
      endSec: t[endIdx],
      durationSec,
      distanceM: Math.round(distM),
      avgPaceSecKm: distM > 30 ? roundTo((durationSec / distM) * 1000, 1) : null,
      avgGapSecKm: avgGap != null ? roundTo(avgGap, 1) : null,
      avgPowerW: avgPowerW != null ? Math.round(avgPowerW) : null,
      avgHr: avgHr != null ? Math.round(avgHr) : null,
      elevGainM: Math.round(elevGainM),
      pointCount: sliceLen,
    };
  }

  return { points, selectionSummary, isNative1s };
}
