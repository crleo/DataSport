import type { WorkoutRow } from "@/db/schema";
import type { WorkoutAnalyticsData } from "@/lib/schemas/workout";
import { addDays, listDateRange, startOfIsoWeek } from "@/lib/date";
import { roundTo } from "@/lib/utils";

export interface PmcPoint {
  date: string;
  tss: number;
  ctl: number;
  atl: number;
  tsb: number;
  acwr: number | null;
  isProjection: boolean;
}

export interface ZoneWindowSummary {
  days: number;
  z1Min: number;
  z2Min: number;
  z3Min: number;
  z1Pct: number;
  z2Pct: number;
  z3Pct: number;
  tidModel: "Polarisé" | "Pyramidal" | "Seuil" | "Données insuffisantes";
}

export interface WeeklyVolumeBucket {
  weekStart: string;
  label: string;
  hours: { run: number; bike: number; swim: number; strength: number; mobility: number; other: number };
  totalHours: number;
  totalKm: number;
  totalElevationM: number;
  totalTss: number;
}

export interface FosterSummary {
  weeklySrpe: number;
  dailyMeanSrpe: number;
  monotony: number;
  strain: number;
  alertHighMonotony: boolean;
}

export interface Load3dSummary {
  days: number;
  metabolic: { tss: number; trimp: number; srpe: number };
  mechanical: { runKm: number; elevationM: number; tonnageKg: number };
  neuromuscular: { z3Min: number; heavySets: number };
}

export interface DecouplingPoint {
  id: string;
  date: string;
  title: string;
  sport: WorkoutRow["sport"];
  decouplingPct: number;
  efficiencyFactor: number | null;
}

function parseAnalytics(w: WorkoutRow): WorkoutAnalyticsData | null {
  if (!w.analyticsJson) return null;
  try {
    return JSON.parse(w.analyticsJson) as WorkoutAnalyticsData;
  } catch {
    return null;
  }
}

/**
 * Computes PMC (CTL tau=42, ATL tau=7, TSB = CTL[t-1] - ATL[t-1], ACWR = ATL / CTL)
 * plus a future projection on planned workouts.
 */
export function computePmcSeries(params: {
  workouts: WorkoutRow[];
  today: string;
  historyDays: number;
  projectionDays?: number;
}): {
  series: PmcPoint[];
  current: { ctl: number; atl: number; tsb: number; acwr: number | null };
} {
  const { workouts, today, historyDays, projectionDays = 14 } = params;
  // Warm up 60 days prior to window for stable CTL exponential moving average
  const warmupStart = addDays(today, -(historyDays + 60));
  const endDate = addDays(today, projectionDays);
  const dates = listDateRange(warmupStart, endDate);

  const tssByDate: Record<string, number> = {};
  for (const w of workouts) {
    if (w.status === "skipped") continue;
    const isFuture = w.date > today;
    const val = isFuture
      ? w.status === "planned"
        ? (w.plannedTss ?? 0)
        : (w.tss ?? w.plannedTss ?? 0)
      : w.status === "completed"
        ? (w.tss ?? w.plannedTss ?? 0)
        : 0;
    if (val > 0) {
      tssByDate[w.date] = (tssByDate[w.date] ?? 0) + val;
    }
  }

  let ctl = 0;
  let atl = 0;
  const full: PmcPoint[] = [];

  for (const date of dates) {
    const tss = roundTo(tssByDate[date] ?? 0, 1);
    const tsb = roundTo(ctl - atl, 1);
    ctl = ctl + (tss - ctl) / 42;
    atl = atl + (tss - atl) / 7;
    const acwr = ctl >= 10 ? roundTo(atl / ctl, 2) : null;

    full.push({
      date,
      tss,
      ctl: roundTo(ctl, 1),
      atl: roundTo(atl, 1),
      tsb,
      acwr,
      isProjection: date > today,
    });
  }

  const displayStart = addDays(today, -historyDays);
  const series = full.filter((p) => p.date >= displayStart);
  const todayPoint = full.find((p) => p.date === today) ?? {
    ctl: 0,
    atl: 0,
    tsb: 0,
    acwr: null,
  };

  return {
    series,
    current: {
      ctl: todayPoint.ctl,
      atl: todayPoint.atl,
      tsb: todayPoint.tsb,
      acwr: todayPoint.acwr,
    },
  };
}

/** Computes 3-zone time distribution and Training Intensity Distribution (TID) classification. */
export function computeZoneDistribution(
  workouts: WorkoutRow[],
  today: string,
  days: number
): ZoneWindowSummary {
  const from = addDays(today, -(days - 1));
  let z1Sec = 0;
  let z2Sec = 0;
  let z3Sec = 0;

  for (const w of workouts) {
    if (w.status !== "completed" || w.date < from || w.date > today) continue;
    const a = parseAnalytics(w);
    if (!a) continue;
    z1Sec += a.zoneSec.z1;
    z2Sec += a.zoneSec.z2;
    z3Sec += a.zoneSec.z3;
  }

  const total = z1Sec + z2Sec + z3Sec;
  if (total < 60) {
    return {
      days,
      z1Min: 0,
      z2Min: 0,
      z3Min: 0,
      z1Pct: 0,
      z2Pct: 0,
      z3Pct: 0,
      tidModel: "Données insuffisantes",
    };
  }

  const z1Pct = roundTo((z1Sec / total) * 100, 1);
  const z2Pct = roundTo((z2Sec / total) * 100, 1);
  const z3Pct = roundTo((z3Sec / total) * 100, 1);

  let tidModel: ZoneWindowSummary["tidModel"] = "Pyramidal";
  if (z1Pct >= 75 && z3Pct > z2Pct) tidModel = "Polarisé";
  else if (z2Pct >= 25 && z2Pct >= z3Pct) tidModel = "Seuil";

  return {
    days,
    z1Min: Math.round(z1Sec / 60),
    z2Min: Math.round(z2Sec / 60),
    z3Min: Math.round(z3Sec / 60),
    z1Pct,
    z2Pct,
    z3Pct,
    tidModel,
  };
}

/** Computes multi-week stacked volume by sport (hours, km, elevation, TSS). */
export function computeWeeklyVolume(
  workouts: WorkoutRow[],
  today: string,
  weeksCount = 10
): WeeklyVolumeBucket[] {
  const currentMon = startOfIsoWeek(today);
  const buckets: WeeklyVolumeBucket[] = [];
  const byWeek: Record<string, WeeklyVolumeBucket> = {};

  for (let i = weeksCount - 1; i >= 0; i--) {
    const ws = addDays(currentMon, -7 * i);
    const b: WeeklyVolumeBucket = {
      weekStart: ws,
      label: ws.slice(5),
      hours: { run: 0, bike: 0, swim: 0, strength: 0, mobility: 0, other: 0 },
      totalHours: 0,
      totalKm: 0,
      totalElevationM: 0,
      totalTss: 0,
    };
    buckets.push(b);
    byWeek[ws] = b;
  }

  for (const w of workouts) {
    if (w.status !== "completed") continue;
    const ws = startOfIsoWeek(w.date);
    const b = byWeek[ws];
    if (!b) continue;
    const h = (w.durationSec ?? 0) / 3600;
    b.hours[w.sport] = roundTo(b.hours[w.sport] + h, 2);
    b.totalHours = roundTo(b.totalHours + h, 2);
    b.totalKm = roundTo(b.totalKm + (w.distanceM ?? 0) / 1000, 1);
    b.totalElevationM = Math.round(b.totalElevationM + (w.elevationGainM ?? 0));
    b.totalTss = Math.round(b.totalTss + (w.tss ?? 0));
  }

  return buckets;
}

/** Computes Foster 7-day sRPE Monotony (mean / SD) & Strain (sum * monotony). Alert if > 2.0. */
export function computeFosterMonotony(
  workouts: WorkoutRow[],
  today: string
): FosterSummary {
  const start = addDays(today, -6);
  const days = listDateRange(start, today);
  const dailyLoads = days.map((d) => {
    let sum = 0;
    for (const w of workouts) {
      if (w.status !== "completed" || w.date !== d) continue;
      // Fallback to TSS * 4 if sRPE wasn't logged, so monotony still works smoothly
      const load = w.srpe ?? (w.tss ? w.tss * 4 : ((w.durationSec ?? 0) / 60) * 4);
      sum += load;
    }
    return sum;
  });

  const weeklySrpe = dailyLoads.reduce((a, b) => a + b, 0);
  const mean = weeklySrpe / 7;
  const variance =
    dailyLoads.reduce((s, v) => s + (v - mean) ** 2, 0) / 7;
  const sd = Math.sqrt(variance);
  const monotony = sd > 0.1 ? roundTo(mean / sd, 2) : weeklySrpe > 0 ? 3.0 : 0;
  const strain = Math.round(weeklySrpe * monotony);

  return {
    weeklySrpe: Math.round(weeklySrpe),
    dailyMeanSrpe: Math.round(mean),
    monotony,
    strain,
    alertHighMonotony: monotony > 2.0 && weeklySrpe > 300,
  };
}

/** Aggregates synthetic 3D load (Metabolic / Mechanical / Neuromuscular) over N days. */
export function computeLoad3d(
  workouts: WorkoutRow[],
  today: string,
  days: number
): Load3dSummary {
  const from = addDays(today, -(days - 1));
  let tss = 0;
  let trimp = 0;
  let srpe = 0;
  let runKm = 0;
  let elevationM = 0;
  let tonnageKg = 0;
  let z3Sec = 0;
  let heavySets = 0;

  for (const w of workouts) {
    if (w.status !== "completed" || w.date < from || w.date > today) continue;
    tss += w.tss ?? 0;
    trimp += w.trimp ?? 0;
    srpe += w.srpe ?? 0;
    if (w.sport === "run") runKm += (w.distanceM ?? 0) / 1000;
    elevationM += w.elevationGainM ?? 0;

    const a = parseAnalytics(w);
    if (a) {
      tonnageKg += a.mechanicalTonnageKg;
      z3Sec += a.zoneSec.z3;
      heavySets += a.heavyStrengthSets;
    }
  }

  return {
    days,
    metabolic: {
      tss: Math.round(tss),
      trimp: Math.round(trimp),
      srpe: Math.round(srpe),
    },
    mechanical: {
      runKm: roundTo(runKm, 1),
      elevationM: Math.round(elevationM),
      tonnageKg: Math.round(tonnageKg),
    },
    neuromuscular: {
      z3Min: Math.round(z3Sec / 60),
      heavySets,
    },
  };
}

export function extractDecouplingHistory(
  workouts: WorkoutRow[],
  limit = 12
): DecouplingPoint[] {
  const out: DecouplingPoint[] = [];
  for (const w of workouts) {
    if (w.status !== "completed") continue;
    const a = parseAnalytics(w);
    if (a && a.decouplingPct != null) {
      out.push({
        id: w.id,
        date: w.date,
        title: w.title,
        sport: w.sport,
        decouplingPct: a.decouplingPct,
        efficiencyFactor: a.efficiencyFactor,
      });
    }
  }
  return out
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-limit);
}
