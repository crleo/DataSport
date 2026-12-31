import type { WorkoutRow } from "@/db/schema";
import type { WorkoutAnalyticsData, WorkoutStreamsData } from "@/lib/schemas/workout";
import { haversineMeters } from "@/lib/import/gps-utils";
import { formatDuration, formatPace, roundTo } from "@/lib/utils";

export type CompareAxis = "distance" | "time";
export type CompareMetric = "hr" | "pace" | "power" | "elev";

export interface CompareOverlayPoint {
  x: number;
  a: number | null;
  b: number | null;
}

export interface CompareKpiRow {
  key: string;
  label: string;
  valueA: string;
  valueB: string;
  deltaText: string;
  tone: "good" | "bad" | "neutral";
}

export function rankComparableWorkouts(
  base: WorkoutRow,
  candidates: WorkoutRow[],
  limit = 8
): WorkoutRow[] {
  const baseDur = base.durationSec ?? base.plannedDurationSec ?? 0;
  const baseDist = base.distanceM ?? base.plannedDistanceM ?? 0;
  const baseWords = new Set(
    base.title
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length >= 3)
  );

  return candidates
    .filter((c) => c.id !== base.id && c.sport === base.sport && c.status === "completed")
    .map((c) => {
      let score = 0;
      const cDur = c.durationSec ?? 0;
      const cDist = c.distanceM ?? 0;

      if (baseDist > 500 && cDist > 500) {
        const diffRatio = Math.abs(cDist - baseDist) / baseDist;
        score += Math.max(0, 50 - diffRatio * 120);
      }
      if (baseDur > 300 && cDur > 300) {
        const diffRatio = Math.abs(cDur - baseDur) / baseDur;
        score += Math.max(0, 35 - diffRatio * 90);
      }
      for (const word of c.title.toLowerCase().split(/\W+/)) {
        if (word.length >= 3 && baseWords.has(word)) score += 12;
      }
      // Mild recency tie-breaker
      if (c.date >= base.date) score += 2;
      return { workout: c, score };
    })
    .sort((a, b) => b.score - a.score || b.workout.date.localeCompare(a.workout.date))
    .slice(0, limit)
    .map((x) => x.workout);
}

function buildCumulativeDistKm(streams: WorkoutStreamsData): number[] {
  const n = streams.t.length;
  const distKm: number[] = new Array(n).fill(0);
  let cumM = 0;
  for (let i = 1; i < n; i++) {
    let segM = 0;
    const la1 = streams.lat?.[i - 1];
    const lo1 = streams.lon?.[i - 1];
    const la2 = streams.lat?.[i];
    const lo2 = streams.lon?.[i];
    if (la1 != null && lo1 != null && la2 != null && lo2 != null) {
      segM = haversineMeters(la1, lo1, la2, lo2);
    } else {
      const dt = Math.max(0, streams.t[i] - streams.t[i - 1]);
      const spd = streams.speed?.[i] ?? (streams.pace?.[i] ? 1000 / streams.pace[i]! : 0);
      if (spd > 0 && spd < 25) segM = spd * dt;
    }
    cumM += segM;
    distKm[i] = cumM / 1000;
  }
  return distKm;
}

function extractMetricValue(
  streams: WorkoutStreamsData,
  idx: number,
  metric: CompareMetric
): number | null {
  if (metric === "hr") return streams.hr?.[idx] ?? null;
  if (metric === "power") return streams.power?.[idx] ?? null;
  if (metric === "elev") return streams.elev?.[idx] ?? null;
  const p = streams.pace?.[idx] ?? null;
  return p != null && p >= 150 && p <= 660 ? Math.round(p) : null;
}

function sampleSeriesOnGrid(
  streams: WorkoutStreamsData | null,
  axis: CompareAxis,
  metric: CompareMetric,
  gridX: number[]
): Array<number | null> {
  if (!streams || streams.t.length < 2) return gridX.map(() => null);
  const xs =
    axis === "time"
      ? streams.t.map((sec) => sec / 60)
      : buildCumulativeDistKm(streams);
  const maxX = xs[xs.length - 1] ?? 0;
  if (maxX <= 0) return gridX.map(() => null);

  let cursor = 0;
  return gridX.map((target) => {
    if (target > maxX) return null;
    while (cursor < xs.length - 1 && xs[cursor] < target) {
      cursor += 1;
    }
    return extractMetricValue(streams, cursor, metric);
  });
}

export function buildOverlaySeries(params: {
  streamsA: WorkoutStreamsData | null;
  streamsB: WorkoutStreamsData | null;
  axis: CompareAxis;
  metric: CompareMetric;
  pointsCount?: number;
}): CompareOverlayPoint[] {
  const { streamsA, streamsB, axis, metric, pointsCount = 140 } = params;
  const getMax = (s: WorkoutStreamsData | null) => {
    if (!s || s.t.length < 2) return 0;
    if (axis === "time") return (s.t[s.t.length - 1] ?? 0) / 60;
    const d = buildCumulativeDistKm(s);
    return d[d.length - 1] ?? 0;
  };

  const maxX = Math.max(getMax(streamsA), getMax(streamsB));
  if (maxX <= 0) return [];

  const gridX = Array.from({ length: pointsCount }, (_, i) =>
    roundTo((i / (pointsCount - 1)) * maxX, 2)
  );
  const ysA = sampleSeriesOnGrid(streamsA, axis, metric, gridX);
  const ysB = sampleSeriesOnGrid(streamsB, axis, metric, gridX);

  return gridX.map((x, idx) => ({ x, a: ysA[idx], b: ysB[idx] }));
}

function signedDelta(
  a: number | null | undefined,
  b: number | null | undefined,
  unit: string,
  higherIsBetter: boolean | null
): { text: string; tone: "good" | "bad" | "neutral" } {
  if (a == null || b == null) return { text: "—", tone: "neutral" };
  const diff = roundTo(a - b, 2);
  if (Math.abs(diff) < 0.01) return { text: "0", tone: "neutral" };
  const sign = diff > 0 ? "+" : "";
  const tone =
    higherIsBetter == null
      ? "neutral"
      : (higherIsBetter ? diff > 0 : diff < 0)
        ? "good"
        : "bad";
  return { text: `${sign}${diff}${unit}`, tone };
}

export function computeCompareKpis(params: {
  workoutA: WorkoutRow;
  analyticsA: WorkoutAnalyticsData;
  workoutB: WorkoutRow;
  analyticsB: WorkoutAnalyticsData;
}): CompareKpiRow[] {
  const { workoutA: a, analyticsA: aa, workoutB: b, analyticsB: ba } = params;
  const rows: CompareKpiRow[] = [];

  const durA = a.durationSec ?? a.plannedDurationSec;
  const durB = b.durationSec ?? b.plannedDurationSec;
  const durD = signedDelta(
    durA != null ? Math.round(durA / 60) : null,
    durB != null ? Math.round(durB / 60) : null,
    " min",
    null
  );
  rows.push({
    key: "duration",
    label: "Durée",
    valueA: formatDuration(durA),
    valueB: formatDuration(durB),
    deltaText: durD.text,
    tone: durD.tone,
  });

  const distD = signedDelta(
    a.distanceM != null ? roundTo(a.distanceM / 1000, 2) : null,
    b.distanceM != null ? roundTo(b.distanceM / 1000, 2) : null,
    " km",
    null
  );
  rows.push({
    key: "distance",
    label: "Distance",
    valueA: a.distanceM ? `${(a.distanceM / 1000).toFixed(2)} km` : "—",
    valueB: b.distanceM ? `${(b.distanceM / 1000).toFixed(2)} km` : "—",
    deltaText: distD.text,
    tone: distD.tone,
  });

  if (a.sport === "run" || b.sport === "run") {
    const pD = signedDelta(
      a.avgPaceSecKm != null ? Math.round(a.avgPaceSecKm) : null,
      b.avgPaceSecKm != null ? Math.round(b.avgPaceSecKm) : null,
      " s/km",
      false
    );
    rows.push({
      key: "pace",
      label: "Allure moy.",
      valueA: a.avgPaceSecKm ? formatPace(a.avgPaceSecKm) : "—",
      valueB: b.avgPaceSecKm ? formatPace(b.avgPaceSecKm) : "—",
      deltaText: pD.text,
      tone: pD.tone,
    });
  } else {
    const pA = a.normalizedPowerW ?? a.avgPowerW;
    const pB = b.normalizedPowerW ?? b.avgPowerW;
    const pD = signedDelta(
      pA != null ? Math.round(pA) : null,
      pB != null ? Math.round(pB) : null,
      " W",
      true
    );
    rows.push({
      key: "power",
      label: "Puissance / NP",
      valueA: pA ? `${Math.round(pA)} W` : "—",
      valueB: pB ? `${Math.round(pB)} W` : "—",
      deltaText: pD.text,
      tone: pD.tone,
    });
  }

  const hrD = signedDelta(
    a.avgHr != null ? Math.round(a.avgHr) : null,
    b.avgHr != null ? Math.round(b.avgHr) : null,
    " bpm",
    false
  );
  rows.push({
    key: "hr",
    label: "FC moyenne",
    valueA: a.avgHr ? `${Math.round(a.avgHr)} bpm` : "—",
    valueB: b.avgHr ? `${Math.round(b.avgHr)} bpm` : "—",
    deltaText: hrD.text,
    tone: hrD.tone,
  });

  const efD = signedDelta(aa.efficiencyFactor, ba.efficiencyFactor, "", true);
  rows.push({
    key: "ef",
    label: "Efficience (EF)",
    valueA: aa.efficiencyFactor != null ? aa.efficiencyFactor.toFixed(2) : "—",
    valueB: ba.efficiencyFactor != null ? ba.efficiencyFactor.toFixed(2) : "—",
    deltaText: efD.text,
    tone: efD.tone,
  });

  const decD = signedDelta(aa.decouplingPct, ba.decouplingPct, "%", false);
  rows.push({
    key: "decoupling",
    label: "Découplage Pa:Hr",
    valueA: aa.decouplingPct != null ? `${aa.decouplingPct.toFixed(1)}%` : "—",
    valueB: ba.decouplingPct != null ? `${ba.decouplingPct.toFixed(1)}%` : "—",
    deltaText: decD.text,
    tone: decD.tone,
  });

  const tssD = signedDelta(
    a.tss != null ? Math.round(a.tss) : null,
    b.tss != null ? Math.round(b.tss) : null,
    " TSS",
    null
  );
  rows.push({
    key: "tss",
    label: "Charge (TSS)",
    valueA: a.tss ? `${Math.round(a.tss)}` : "—",
    valueB: b.tss ? `${Math.round(b.tss)}` : "—",
    deltaText: tssD.text,
    tone: tssD.tone,
  });

  return rows;
}
