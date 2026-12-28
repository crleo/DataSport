import type { WorkoutRow } from "@/db/schema";
import type { WorkoutAnalyticsData, ZoneKey } from "@/lib/schemas/workout";
import { addDays } from "@/lib/date";
import { roundTo } from "@/lib/utils";
import { normalizeRunCadenceSpm } from "./biomechanics";

export interface RunLabPoint {
  id: string;
  date: string;
  label: string;
  title: string;
  zone: ZoneKey;
  durationMin: number;
  distanceKm: number;
  paceSecKm: number | null;
  avgHr: number | null;
  ef: number | null;
  beatsPerKm: number | null;
  economyIndex: number | null;
  runningCost: number | null;
  durabilityScore: number | null;
  decouplingPct: number | null;
  strideDriftPct: number | null;
  isLong: boolean;
  cadenceSpm: number | null;
  strideLengthM: number | null;
  verticalOscCm: number | null;
  verticalRatioPct: number | null;
  gctMs: number | null;
  gctBalancePct: number | null;
}

export interface BikeLabPoint {
  id: string;
  date: string;
  label: string;
  title: string;
  zone: ZoneKey;
  durationMin: number;
  distanceKm: number;
  npW: number | null;
  avgPowerW: number | null;
  avgHr: number | null;
  efWPerBpm: number | null;
  wPerKg: number | null;
  vi: number | null;
  durabilityScore: number | null;
  decouplingPct: number | null;
  isLong: boolean;
  cadenceRpm: number | null;
  lrBalancePct: number | null;
}

export interface Baseline28d {
  count: number;
  ef: number | null;
  beatsPerKm: number | null;
  economyIndex: number | null;
  durabilityScore: number | null;
  decouplingPct: number | null;
  cadence: number | null;
  strideLengthM: number | null;
  verticalRatioPct: number | null;
  gctMs: number | null;
  cyclingEf: number | null;
  bikeWPerKg: number | null;
  vi: number | null;
}

export interface SessionDiagnosticItem {
  tone: "good" | "warn" | "neutral";
  title: string;
  detail: string;
}

export function parseWorkoutAnalytics(raw: string | null | undefined): WorkoutAnalyticsData | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WorkoutAnalyticsData;
  } catch {
    return null;
  }
}

function meanOf(nums: Array<number | null | undefined>): number | null {
  const valid = nums.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => a + b, 0) / valid.length;
}

function resolveZoneFromAnalytics(a: WorkoutAnalyticsData | null): ZoneKey {
  if (a?.dominantZone) return a.dominantZone;
  if (!a) return "Z1";
  const tot = a.zoneSec.z1 + a.zoneSec.z2 + a.zoneSec.z3;
  if (tot <= 0) return "Z1";
  if (a.zoneSec.z3 / tot >= 0.15) return "Z3";
  if (a.zoneSec.z2 / tot >= 0.25) return "Z2";
  return "Z1";
}

/** Extracts longitudinal Run Lab metrics (Running Economy, Durability, Stride Biomechanics). */
export function extractRunLabSeries(
  workouts: WorkoutRow[],
  today: string,
  days: number
): RunLabPoint[] {
  const from = addDays(today, -days);
  const out: RunLabPoint[] = [];

  for (const w of workouts) {
    if (w.status !== "completed" || w.sport !== "run") continue;
    if (w.date < from || w.date > today) continue;
    const a = parseWorkoutAnalytics(w.analyticsJson);
    const bio = a?.biomechanics;
    const eco = a?.economy;
    const dur = a?.durability;
    const refPace = w.ngpSecKm ?? w.avgPaceSecKm ?? null;

    const fallbackBeats =
      eco?.beatsPerKm ??
      (w.avgHr && refPace && refPace > 150 ? Math.round(w.avgHr * (refPace / 60)) : null);
    const fallbackEf =
      a?.efficiencyFactor ??
      (w.avgHr && refPace && refPace > 150 ? roundTo(((1000 / refPace) * 60) / w.avgHr, 3) : null);
    const cad = bio?.avgCadenceSpm ?? normalizeRunCadenceSpm(w.avgCadence);
    const fallbackStride =
      bio?.avgStrideLengthM ??
      (cad && w.distanceM && w.durationSec && w.durationSec > 60
        ? roundTo(w.distanceM / w.durationSec / (cad / 60), 2)
        : null);

    out.push({
      id: w.id,
      date: w.date,
      label: w.date.slice(5),
      title: w.title,
      zone: resolveZoneFromAnalytics(a),
      durationMin: Math.round((w.durationSec ?? 0) / 60),
      distanceKm: roundTo((w.distanceM ?? 0) / 1000, 1),
      paceSecKm: refPace,
      avgHr: w.avgHr != null ? Math.round(w.avgHr) : null,
      ef: fallbackEf,
      beatsPerKm: fallbackBeats,
      economyIndex: eco?.runningEconomyIndex ?? null,
      runningCost: eco?.runningCostWPerKgMs ?? null,
      durabilityScore: dur?.score ?? null,
      decouplingPct: a?.decouplingPct ?? null,
      strideDriftPct: dur?.strideDriftPct ?? null,
      isLong: dur?.isLongSession ?? (w.durationSec ?? 0) >= 3300,
      cadenceSpm: cad,
      strideLengthM: fallbackStride,
      verticalOscCm: bio?.avgVerticalOscCm ?? null,
      verticalRatioPct: bio?.avgVerticalRatioPct ?? null,
      gctMs: bio?.avgGctMs ?? null,
      gctBalancePct: bio?.avgGctBalancePct ?? null,
    });
  }

  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Extracts longitudinal Bike Lab metrics (Cycling Efficiency, Durability, Pedaling). */
export function extractBikeLabSeries(
  workouts: WorkoutRow[],
  today: string,
  days: number,
  weightKg?: number
): BikeLabPoint[] {
  const from = addDays(today, -days);
  const out: BikeLabPoint[] = [];

  for (const w of workouts) {
    if (w.status !== "completed" || w.sport !== "bike") continue;
    if (w.date < from || w.date > today) continue;
    const a = parseWorkoutAnalytics(w.analyticsJson);
    const bio = a?.biomechanics;
    const eco = a?.economy;
    const dur = a?.durability;
    const refW = w.normalizedPowerW ?? w.avgPowerW ?? null;

    const fallbackEf =
      eco?.cyclingEfWPerBpm ??
      a?.efficiencyFactor ??
      (refW && w.avgHr && w.avgHr > 60 ? roundTo(refW / w.avgHr, 2) : null);
    const fallbackWkg =
      eco?.bikeWPerKg ??
      (refW && weightKg && weightKg > 35 ? roundTo(refW / weightKg, 2) : null);
    const fallbackVi =
      bio?.variabilityIndex ??
      (w.normalizedPowerW && w.avgPowerW && w.avgPowerW > 20
        ? roundTo(w.normalizedPowerW / w.avgPowerW, 2)
        : null);

    out.push({
      id: w.id,
      date: w.date,
      label: w.date.slice(5),
      title: w.title,
      zone: resolveZoneFromAnalytics(a),
      durationMin: Math.round((w.durationSec ?? 0) / 60),
      distanceKm: roundTo((w.distanceM ?? 0) / 1000, 1),
      npW: w.normalizedPowerW != null ? Math.round(w.normalizedPowerW) : null,
      avgPowerW: w.avgPowerW != null ? Math.round(w.avgPowerW) : null,
      avgHr: w.avgHr != null ? Math.round(w.avgHr) : null,
      efWPerBpm: fallbackEf,
      wPerKg: fallbackWkg,
      vi: fallbackVi,
      durabilityScore: dur?.score ?? null,
      decouplingPct: a?.decouplingPct ?? null,
      isLong: dur?.isLongSession ?? (w.durationSec ?? 0) >= 5400,
      cadenceRpm: bio?.avgBikeCadenceRpm ?? (w.avgCadence ? Math.round(w.avgCadence) : null),
      lrBalancePct: bio?.avgLrBalancePct ?? null,
    });
  }

  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Computes 28-day same-sport baseline prior to a target workout for delta badges. */
export function computeSameSportBaseline28d(
  target: WorkoutRow,
  peers: WorkoutRow[],
  weightKg?: number
): Baseline28d {
  const from = addDays(target.date, -28);
  const relevant = peers.filter(
    (w) =>
      w.id !== target.id &&
      w.status === "completed" &&
      w.sport === target.sport &&
      w.date >= from &&
      w.date <= target.date
  );

  if (target.sport === "run") {
    const pts = extractRunLabSeries(relevant, target.date, 28);
    return {
      count: pts.length,
      ef: meanOf(pts.map((p) => p.ef)) != null ? roundTo(meanOf(pts.map((p) => p.ef))!, 3) : null,
      beatsPerKm: meanOf(pts.map((p) => p.beatsPerKm)) != null ? Math.round(meanOf(pts.map((p) => p.beatsPerKm))!) : null,
      economyIndex: meanOf(pts.map((p) => p.economyIndex)) != null ? Math.round(meanOf(pts.map((p) => p.economyIndex))!) : null,
      durabilityScore: meanOf(pts.map((p) => p.durabilityScore)) != null ? Math.round(meanOf(pts.map((p) => p.durabilityScore))!) : null,
      decouplingPct: meanOf(pts.map((p) => p.decouplingPct)) != null ? roundTo(meanOf(pts.map((p) => p.decouplingPct))!, 1) : null,
      cadence: meanOf(pts.map((p) => p.cadenceSpm)) != null ? roundTo(meanOf(pts.map((p) => p.cadenceSpm))!, 1) : null,
      strideLengthM: meanOf(pts.map((p) => p.strideLengthM)) != null ? roundTo(meanOf(pts.map((p) => p.strideLengthM))!, 2) : null,
      verticalRatioPct: meanOf(pts.map((p) => p.verticalRatioPct)) != null ? roundTo(meanOf(pts.map((p) => p.verticalRatioPct))!, 1) : null,
      gctMs: meanOf(pts.map((p) => p.gctMs)) != null ? Math.round(meanOf(pts.map((p) => p.gctMs))!) : null,
      cyclingEf: null,
      bikeWPerKg: null,
      vi: null,
    };
  }

  const pts = extractBikeLabSeries(relevant, target.date, 28, weightKg);
  return {
    count: pts.length,
    ef: null,
    beatsPerKm: null,
    economyIndex: null,
    durabilityScore: meanOf(pts.map((p) => p.durabilityScore)) != null ? Math.round(meanOf(pts.map((p) => p.durabilityScore))!) : null,
    decouplingPct: meanOf(pts.map((p) => p.decouplingPct)) != null ? roundTo(meanOf(pts.map((p) => p.decouplingPct))!, 1) : null,
    cadence: meanOf(pts.map((p) => p.cadenceRpm)) != null ? Math.round(meanOf(pts.map((p) => p.cadenceRpm))!) : null,
    strideLengthM: null,
    verticalRatioPct: null,
    gctMs: null,
    cyclingEf: meanOf(pts.map((p) => p.efWPerBpm)) != null ? roundTo(meanOf(pts.map((p) => p.efWPerBpm))!, 2) : null,
    bikeWPerKg: meanOf(pts.map((p) => p.wPerKg)) != null ? roundTo(meanOf(pts.map((p) => p.wPerKg))!, 2) : null,
    vi: meanOf(pts.map((p) => p.vi)) != null ? roundTo(meanOf(pts.map((p) => p.vi))!, 2) : null,
  };
}

/** Builds 2-4 concise French data-driven insights for a single session. */
export function buildSessionDiagnosis(
  workout: WorkoutRow,
  analytics: WorkoutAnalyticsData | null,
  baseline: Baseline28d
): SessionDiagnosticItem[] {
  const items: SessionDiagnosticItem[] = [];
  if (!analytics) return items;

  const { decouplingPct, efficiencyFactor, biomechanics, economy, durability } = analytics;

  // 1. Aerobic durability / decoupling
  if (decouplingPct != null) {
    if (decouplingPct <= 5) {
      items.push({
        tone: "good",
        title: `Excellente durabilité aérobie (${decouplingPct > 0 ? "+" : ""}${decouplingPct} %)`,
        detail:
          durability?.isLongSession
            ? "Sortie longue tenue sans dérive cardiaque majeure : base aérobie solide."
            : "Rapport rendement / FC très stable entre la 1re et la 2e moitié.",
      });
    } else if (decouplingPct <= 9) {
      items.push({
        tone: "neutral",
        title: `Dérive aérobie modérée (+${decouplingPct} %)`,
        detail: "Légère fatigue ou chaleur sur la 2e moitié — à surveiller sur les sorties longues.",
      });
    } else {
      items.push({
        tone: "warn",
        title: `Découplage élevé (+${decouplingPct} %)`,
        detail: "Coût cardiaque en nette hausse en fin de séance (hydratation, allure trop haute ou fatigue).",
      });
    }
  }

  // 2. Running economy vs 28d baseline
  if (workout.sport === "run" && efficiencyFactor != null && baseline.ef != null && baseline.ef > 0) {
    const deltaPct = roundTo(((efficiencyFactor - baseline.ef) / baseline.ef) * 100, 1);
    if (deltaPct >= 2.5) {
      items.push({
        tone: "good",
        title: `Économie de course en hausse (+${deltaPct} % vs 28j)`,
        detail: `EF ${efficiencyFactor.toFixed(2)} vs moyenne ${baseline.ef.toFixed(2)}${economy?.beatsPerKm ? ` · ${economy.beatsPerKm} batt./km` : ""}.`,
      });
    } else if (deltaPct <= -3.5) {
      items.push({
        tone: "warn",
        title: `Économie de course en retrait (${deltaPct} % vs 28j)`,
        detail: `EF ${efficiencyFactor.toFixed(2)} vs moyenne ${baseline.ef.toFixed(2)} — possible fatigue accumulée ou terrain exigeant.`,
      });
    }
  }

  // 3. Cycling efficiency vs 28d baseline
  if (workout.sport === "bike" && economy?.cyclingEfWPerBpm != null && baseline.cyclingEf != null && baseline.cyclingEf > 0) {
    const deltaPct = roundTo(((economy.cyclingEfWPerBpm - baseline.cyclingEf) / baseline.cyclingEf) * 100, 1);
    if (Math.abs(deltaPct) >= 2.5) {
      items.push({
        tone: deltaPct > 0 ? "good" : "warn",
        title: `Efficience vélo ${deltaPct > 0 ? "+" : ""}${deltaPct} % vs 28j`,
        detail: `${economy.cyclingEfWPerBpm.toFixed(2)} W/bpm (moyenne 28j : ${baseline.cyclingEf.toFixed(2)} W/bpm).`,
      });
    }
  }

  // 4. Stride / Biomechanical fatigue resistance (Run)
  if (workout.sport === "run" && durability?.strideDriftPct != null) {
    if (Math.abs(durability.strideDriftPct) <= 2.5) {
      items.push({
        tone: "good",
        title: `Foulée très stable (${durability.strideDriftPct > 0 ? "+" : ""}${durability.strideDriftPct} %)`,
        detail: `Longueur de foulée maintenue (${durability.firstHalfStrideM} m → ${durability.secondHalfStrideM} m) jusqu'au bout.`,
      });
    } else if (durability.strideDriftPct < -3.5) {
      items.push({
        tone: "warn",
        title: `Affaissement de foulée en 2e moitié (${durability.strideDriftPct} %)`,
        detail: `La foulée passe de ${durability.firstHalfStrideM} m à ${durability.secondHalfStrideM} m — signe de fatigue musculaire.`,
      });
    }
  }

  // 5. Vertical ratio / GCT insight
  if (workout.sport === "run" && biomechanics?.avgVerticalRatioPct != null) {
    const vr = biomechanics.avgVerticalRatioPct;
    if (vr <= 7.5) {
      items.push({
        tone: "good",
        title: `Ratio vertical très efficient (${vr} %)`,
        detail: `Peu d'énergie gaspillée en rebond vertical${biomechanics.avgGctMs ? ` · GCT ${biomechanics.avgGctMs} ms` : ""}.`,
      });
    } else if (vr >= 9.5) {
      items.push({
        tone: "neutral",
        title: `Ratio vertical élevé (${vr} %)`,
        detail: "Travailler légèrement la cadence peut réduire le rebond et améliorer l'économie.",
      });
    }
  }

  return items.slice(0, 4);
}
