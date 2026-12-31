import type { DailyWellnessRow, WorkoutRow } from "@/db/schema";
import { addDays, listDateRange } from "@/lib/date";
import { roundTo } from "@/lib/utils";

export interface RecoveryDayPoint {
  date: string;
  hrvMs: number | null;
  hrvBaseMean: number | null;
  hrvBandLow: number | null;
  hrvBandHigh: number | null;
  restingHr: number | null;
  sleepHours: number | null;
  sleepQuality: number | null;
  weightKg: number | null;
  weightMa7: number | null;
  energy: number | null;
  soreness: number | null;
  tss: number;
  srpe: number;
}

export interface RecoveryOverviewStats {
  hrv7d: number | null;
  hrv28d: number | null;
  hrvStd28d: number | null;
  rhr7d: number | null;
  rhr28d: number | null;
  sleep7dHours: number | null;
  sleep28dHours: number | null;
  weightLatest: number | null;
  weightMa7: number | null;
  weightDelta28d: number | null;
  loggedDays28d: number;
}

export interface LoadRecoveryPoint {
  date: string;
  load3dTss: number;
  hrvMs: number | null;
  energy: number | null;
  soreness: number | null;
}

export interface LoadRecoveryCorrelation {
  points: LoadRecoveryPoint[];
  hrvCorrelationR: number | null;
  energyCorrelationR: number | null;
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function stdDev(nums: number[]): number | null {
  if (nums.length < 3) return null;
  const m = avg(nums)!;
  const variance = nums.reduce((acc, v) => acc + (v - m) ** 2, 0) / nums.length;
  return Math.sqrt(variance);
}

export function pearsonR(xs: number[], ys: number[]): number | null {
  if (xs.length !== ys.length || xs.length < 4) return null;
  const mx = avg(xs)!;
  const my = avg(ys)!;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < xs.length; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const denom = Math.sqrt(dx * dy);
  if (denom <= 1e-9) return null;
  return roundTo(num / denom, 2);
}

export function buildRecoverySeries(params: {
  wellnessRows: DailyWellnessRow[];
  workouts: WorkoutRow[];
  today: string;
  historyDays: number;
}): RecoveryDayPoint[] {
  const { wellnessRows, workouts, today, historyDays } = params;
  const startDate = addDays(today, -(historyDays - 1));
  const baselineStart = addDays(startDate, -28);

  const wellnessByDate = new Map<string, DailyWellnessRow>();
  for (const w of wellnessRows) wellnessByDate.set(w.date, w);

  const tssByDate = new Map<string, number>();
  const srpeByDate = new Map<string, number>();
  for (const w of workouts) {
    if (w.status !== "completed") continue;
    tssByDate.set(w.date, (tssByDate.get(w.date) ?? 0) + (w.tss ?? 0));
    srpeByDate.set(w.date, (srpeByDate.get(w.date) ?? 0) + (w.srpe ?? 0));
  }

  const allDates = listDateRange(baselineStart, today);
  const series: RecoveryDayPoint[] = [];

  for (let i = 0; i < allDates.length; i++) {
    const date = allDates[i];
    if (date < startDate) continue;

    // 28-day trailing HRV baseline (including up to current day)
    const hrvWindow: number[] = [];
    for (let j = Math.max(0, i - 27); j <= i; j++) {
      const h = wellnessByDate.get(allDates[j])?.hrvMs;
      if (typeof h === "number" && Number.isFinite(h)) hrvWindow.push(h);
    }
    const hrvMean = avg(hrvWindow);
    const hrvSd = stdDev(hrvWindow);

    // 7-day trailing weight moving average
    const wtWindow: number[] = [];
    for (let j = Math.max(0, i - 6); j <= i; j++) {
      const wt = wellnessByDate.get(allDates[j])?.weightKg;
      if (typeof wt === "number" && Number.isFinite(wt)) wtWindow.push(wt);
    }
    const wtMa = avg(wtWindow);

    const row = wellnessByDate.get(date);
    series.push({
      date,
      hrvMs: row?.hrvMs ?? null,
      hrvBaseMean: hrvMean != null ? roundTo(hrvMean, 1) : null,
      hrvBandLow:
        hrvMean != null && hrvSd != null ? roundTo(Math.max(5, hrvMean - hrvSd), 1) : null,
      hrvBandHigh: hrvMean != null && hrvSd != null ? roundTo(hrvMean + hrvSd, 1) : null,
      restingHr: row?.restingHr ?? null,
      sleepHours: row?.sleepDurationMin != null ? roundTo(row.sleepDurationMin / 60, 2) : null,
      sleepQuality: row?.sleepQuality ?? null,
      weightKg: row?.weightKg ?? null,
      weightMa7: wtMa != null ? roundTo(wtMa, 2) : null,
      energy: row?.energy ?? null,
      soreness: row?.soreness ?? null,
      tss: roundTo(tssByDate.get(date) ?? 0, 1),
      srpe: roundTo(srpeByDate.get(date) ?? 0, 0),
    });
  }

  return series;
}

export function computeRecoveryOverview(
  wellnessRows: DailyWellnessRow[],
  today: string
): RecoveryOverviewStats {
  const from7 = addDays(today, -6);
  const from28 = addDays(today, -27);
  const rows7 = wellnessRows.filter((r) => r.date >= from7 && r.date <= today);
  const rows28 = wellnessRows.filter((r) => r.date >= from28 && r.date <= today);

  const pickNums = (rows: DailyWellnessRow[], getter: (r: DailyWellnessRow) => number | null) =>
    rows.map(getter).filter((v): v is number => typeof v === "number" && Number.isFinite(v));

  const hrv7 = avg(pickNums(rows7, (r) => r.hrvMs));
  const hrv28Nums = pickNums(rows28, (r) => r.hrvMs);
  const hrv28 = avg(hrv28Nums);
  const hrvStd28 = stdDev(hrv28Nums);

  const rhr7 = avg(pickNums(rows7, (r) => r.restingHr));
  const rhr28 = avg(pickNums(rows28, (r) => r.restingHr));

  const sleep7 = avg(
    pickNums(rows7, (r) => (r.sleepDurationMin != null ? r.sleepDurationMin / 60 : null))
  );
  const sleep28 = avg(
    pickNums(rows28, (r) => (r.sleepDurationMin != null ? r.sleepDurationMin / 60 : null))
  );

  const weights28 = rows28
    .filter((r) => typeof r.weightKg === "number" && Number.isFinite(r.weightKg))
    .sort((a, b) => a.date.localeCompare(b.date));
  const weightLatest = weights28.length > 0 ? weights28[weights28.length - 1].weightKg! : null;
  const weights7 = pickNums(rows7, (r) => r.weightKg);
  const weightMa7 = avg(weights7);
  const weightDelta28d =
    weights28.length >= 2
      ? roundTo(weights28[weights28.length - 1].weightKg! - weights28[0].weightKg!, 2)
      : null;

  return {
    hrv7d: hrv7 != null ? roundTo(hrv7, 1) : null,
    hrv28d: hrv28 != null ? roundTo(hrv28, 1) : null,
    hrvStd28d: hrvStd28 != null ? roundTo(hrvStd28, 1) : null,
    rhr7d: rhr7 != null ? roundTo(rhr7, 1) : null,
    rhr28d: rhr28 != null ? roundTo(rhr28, 1) : null,
    sleep7dHours: sleep7 != null ? roundTo(sleep7, 2) : null,
    sleep28dHours: sleep28 != null ? roundTo(sleep28, 2) : null,
    weightLatest: weightLatest != null ? roundTo(weightLatest, 1) : null,
    weightMa7: weightMa7 != null ? roundTo(weightMa7, 2) : null,
    weightDelta28d,
    loggedDays28d: rows28.length,
  };
}

export function buildLoadRecoveryCorrelation(
  series: RecoveryDayPoint[]
): LoadRecoveryCorrelation {
  const points: LoadRecoveryPoint[] = [];
  for (let i = 2; i < series.length; i++) {
    const cur = series[i];
    if (cur.hrvMs == null && cur.energy == null && cur.soreness == null) continue;
    // Prior 3-day cumulative TSS (D-3..D-1) vs morning recovery on day D
    const load3dTss = roundTo(
      series[i - 1].tss + series[i - 2].tss + (i >= 3 ? series[i - 3].tss : 0),
      1
    );
    points.push({
      date: cur.date,
      load3dTss,
      hrvMs: cur.hrvMs,
      energy: cur.energy,
      soreness: cur.soreness,
    });
  }

  const hrvPairs = points.filter((p) => p.hrvMs != null);
  const energyPairs = points.filter((p) => p.energy != null);

  return {
    points,
    hrvCorrelationR: pearsonR(
      hrvPairs.map((p) => p.load3dTss),
      hrvPairs.map((p) => p.hrvMs!)
    ),
    energyCorrelationR: pearsonR(
      energyPairs.map((p) => p.load3dTss),
      energyPairs.map((p) => p.energy!)
    ),
  };
}
