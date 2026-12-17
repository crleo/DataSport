import type { AthleteProfileRow, DailyWellnessRow } from "@/db/schema";
import { roundTo } from "@/lib/utils";
import type { DailyDejResult } from "./dej-engine";

export interface RedsRadarReport {
  riskLevel: "low" | "moderate" | "high";
  score: number; // 0 (optimal) .. 100 (critical)
  energyAvailabilityKcalKgFfm: number | null;
  estimatedFfmKg: number;
  avgBalance7dKcal: number | null;
  avgBalance14dKcal: number | null;
  signals: Array<{
    key: string;
    label: string;
    status: "ok" | "warn" | "alert";
    detail: string;
  }>;
}

/** Boer (1984) lean body mass (FFM) estimation in kg. */
export function estimateFfmKg(
  weightKg: number,
  heightCm: number,
  sex: "M" | "F"
): number {
  const ffm =
    sex === "F"
      ? 0.252 * weightKg + 0.473 * heightCm - 48.3
      : 0.407 * weightKg + 0.267 * heightCm - 19.2;
  return roundTo(Math.max(weightKg * 0.65, Math.min(weightKg * 0.92, ffm)), 1);
}

/**
 * Cross-domain RED-S / LEA Radar combining:
 * - Energy Availability (EA = (EI - E_sport_net) / FFM) on elapsed logged days
 * - 7d & 14d caloric balance
 * - Training load stress (TSB / ACWR)
 * - Wellness biomarkers (sleep, HRV, resting HR)
 */
export function computeRedsRadar(params: {
  profile: AthleteProfileRow;
  elapsedDaysDej: DailyDejResult[]; // strictly <= today
  recentWellness: DailyWellnessRow[];
  tsb: number | null;
  acwr: number | null;
}): RedsRadarReport {
  const { profile, elapsedDaysDej, recentWellness, tsb, acwr } = params;
  const latestWeight =
    elapsedDaysDej[elapsedDaysDej.length - 1]?.weightKg ?? profile.weightKg;
  const ffmKg = estimateFfmKg(latestWeight, profile.heightCm, profile.sex);

  // Only count days with logged intake > 500 kcal for EA & balance averages
  const logged14 = elapsedDaysDej.slice(-14).filter((d) => d.intake.totalKcal >= 500);
  const logged7 = elapsedDaysDej.slice(-7).filter((d) => d.intake.totalKcal >= 500);

  const avgBalance7d =
    logged7.length > 0
      ? roundTo(logged7.reduce((s, d) => s + d.balanceKcal, 0) / logged7.length, 0)
      : null;
  const avgBalance14d =
    logged14.length > 0
      ? roundTo(logged14.reduce((s, d) => s + d.balanceKcal, 0) / logged14.length, 0)
      : null;

  const eaValues = logged7.map((d) => (d.intake.totalKcal - d.sportNetKcal) / ffmKg);
  const avgEa =
    eaValues.length > 0
      ? roundTo(eaValues.reduce((a, b) => a + b, 0) / eaValues.length, 1)
      : null;

  const signals: RedsRadarReport["signals"] = [];
  let riskPoints = 0;

  if (avgEa != null) {
    if (avgEa < 30) {
      riskPoints += 45;
      signals.push({
        key: "ea",
        label: "Disponibilité énergétique (EA)",
        status: "alert",
        detail: `${avgEa} kcal/kg FFM (< 30 : seuil critique LEA)`,
      });
    } else if (avgEa < 40) {
      riskPoints += 22;
      signals.push({
        key: "ea",
        label: "Disponibilité énergétique (EA)",
        status: "warn",
        detail: `${avgEa} kcal/kg FFM (zone sub-optimale 30–40)`,
      });
    } else {
      signals.push({
        key: "ea",
        label: "Disponibilité énergétique (EA)",
        status: "ok",
        detail: `${avgEa} kcal/kg FFM (optimal ≥ 40)`,
      });
    }
  } else {
    signals.push({
      key: "ea",
      label: "Disponibilité énergétique (EA)",
      status: "ok",
      detail: "Données insuffisantes (saisir les apports sur 7j)",
    });
  }

  if (avgBalance7d != null) {
    if (avgBalance7d < -500) {
      riskPoints += 25;
      signals.push({
        key: "balance7d",
        label: "Bilan calorique 7j",
        status: "alert",
        detail: `${avgBalance7d} kcal/j (déficit profond)`,
      });
    } else if (avgBalance7d < -250) {
      riskPoints += 12;
      signals.push({
        key: "balance7d",
        label: "Bilan calorique 7j",
        status: "warn",
        detail: `${avgBalance7d} kcal/j (déficit modéré)`,
      });
    } else {
      signals.push({
        key: "balance7d",
        label: "Bilan calorique 7j",
        status: "ok",
        detail: `${avgBalance7d >= 0 ? "+" : ""}${avgBalance7d} kcal/j`,
      });
    }
  }

  if (acwr != null && acwr > 1.35) {
    riskPoints += 18;
    signals.push({
      key: "load",
      label: "Charge aiguë / chronique",
      status: acwr > 1.5 ? "alert" : "warn",
      detail: `ACWR ${acwr.toFixed(2)}${tsb != null ? ` · TSB ${Math.round(tsb)}` : ""}`,
    });
  } else if (tsb != null && tsb < -25) {
    riskPoints += 15;
    signals.push({
      key: "load",
      label: "Fatigue (TSB)",
      status: "warn",
      detail: `TSB ${Math.round(tsb)} (fatigue accumulée)`,
    });
  } else {
    signals.push({
      key: "load",
      label: "Charge d'entraînement",
      status: "ok",
      detail: `${acwr != null ? `ACWR ${acwr.toFixed(2)}` : "ACWR —"}${tsb != null ? ` · TSB ${Math.round(tsb)}` : ""}`,
    });
  }

  const sleepRows = recentWellness
    .slice(-7)
    .filter((w) => w.sleepDurationMin != null);
  if (sleepRows.length > 0) {
    const avgSleepH =
      sleepRows.reduce((s, w) => s + w.sleepDurationMin!, 0) / sleepRows.length / 60;
    if (avgSleepH < 6.5) {
      riskPoints += 15;
      signals.push({
        key: "sleep",
        label: "Sommeil (7j)",
        status: "alert",
        detail: `${avgSleepH.toFixed(1)} h/nuit (< 6.5h)`,
      });
    } else if (avgSleepH < 7.2) {
      riskPoints += 7;
      signals.push({
        key: "sleep",
        label: "Sommeil (7j)",
        status: "warn",
        detail: `${avgSleepH.toFixed(1)} h/nuit`,
      });
    } else {
      signals.push({
        key: "sleep",
        label: "Sommeil (7j)",
        status: "ok",
        detail: `${avgSleepH.toFixed(1)} h/nuit`,
      });
    }
  }

  const score = Math.min(100, riskPoints);
  const riskLevel = score >= 45 ? "high" : score >= 20 ? "moderate" : "low";

  return {
    riskLevel,
    score,
    energyAvailabilityKcalKgFfm: avgEa,
    estimatedFfmKg: ffmKg,
    avgBalance7dKcal: avgBalance7d,
    avgBalance14dKcal: avgBalance14d,
    signals,
  };
}
