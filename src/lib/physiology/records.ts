import type { AthleteProfileRow, WorkoutRow } from "@/db/schema";
import type { WorkoutAnalyticsData } from "@/lib/schemas/workout";
import { diffDays } from "@/lib/date";
import { estimateRunThresholdsFromRace } from "@/lib/physiology/zones";
import { formatPace, roundTo } from "@/lib/utils";

export interface PersonalRecordItem {
  category: string;
  label: string;
  value: string;
  date: string;
  workoutTitle: string;
}

export interface ThresholdSuggestion {
  metric: "FTP" | "VDOT / LT2 Course";
  currentValue: string;
  suggestedValue: string;
  reason: string;
}

export interface InterferenceConflict {
  dateA: string;
  titleA: string;
  dateB: string;
  titleB: string;
  gapDays: number;
  advice: string;
}

function parseAnalytics(w: WorkoutRow): WorkoutAnalyticsData | null {
  if (!w.analyticsJson) return null;
  try {
    return JSON.parse(w.analyticsJson) as WorkoutAnalyticsData;
  } catch {
    return null;
  }
}

/** Extracts personal records across running distances and cycling power durations. */
export function extractPersonalRecords(workouts: WorkoutRow[]): PersonalRecordItem[] {
  const completed = workouts.filter((w) => w.status === "completed");
  const records: PersonalRecordItem[] = [];

  const runBands: Array<{ label: string; minM: number; maxM: number }> = [
    { label: "Meilleure allure ≥ 5 km", minM: 4800, maxM: 9500 },
    { label: "Meilleure allure ≥ 10 km", minM: 9500, maxM: 19000 },
    { label: "Meilleure allure ≥ Semi", minM: 20500, maxM: 45000 },
  ];

  for (const band of runBands) {
    let best: WorkoutRow | null = null;
    for (const w of completed) {
      if (
        w.sport !== "run" ||
        !w.distanceM ||
        w.distanceM < band.minM ||
        w.distanceM > band.maxM ||
        !w.avgPaceSecKm ||
        w.avgPaceSecKm <= 150
      ) {
        continue;
      }
      if (!best || w.avgPaceSecKm < (best.avgPaceSecKm ?? Infinity)) {
        best = w;
      }
    }
    if (best && best.avgPaceSecKm) {
      records.push({
        category: "Course",
        label: band.label,
        value: formatPace(best.avgPaceSecKm),
        date: best.date,
        workoutTitle: best.title,
      });
    }
  }

  const bikeBands: Array<{ label: string; minSec: number }> = [
    { label: "Puissance max ≥ 20 min", minSec: 1200 },
    { label: "Puissance max ≥ 60 min", minSec: 3600 },
    { label: "Puissance max ≥ 2 h", minSec: 7200 },
  ];

  for (const band of bikeBands) {
    let best: WorkoutRow | null = null;
    let bestPower = 0;
    for (const w of completed) {
      const pwr = w.normalizedPowerW ?? w.avgPowerW ?? 0;
      if (w.sport !== "bike" || !w.durationSec || w.durationSec < band.minSec || pwr <= 0) {
        continue;
      }
      if (pwr > bestPower) {
        best = w;
        bestPower = pwr;
      }
    }
    if (best) {
      records.push({
        category: "Vélo (Puissance)",
        label: band.label,
        value: `${Math.round(bestPower)} W`,
        date: best.date,
        workoutTitle: best.title,
      });
    }
  }

  return records;
}

/** Proposes automatic threshold updates (FTP, VDOT / LT2) based on recent performances. */
export function computeThresholdSuggestions(
  workouts: WorkoutRow[],
  profile: AthleteProfileRow
): ThresholdSuggestion[] {
  const completed = workouts.filter((w) => w.status === "completed");
  const suggestions: ThresholdSuggestion[] = [];

  // 1. Bike FTP suggestion from >= 20 min efforts (0.95 * NP) or >= 60 min (1.0 * NP)
  let bestImpliedFtp = 0;
  let ftpSource = "";
  for (const w of completed) {
    if (w.sport !== "bike" || !w.durationSec) continue;
    const np = w.normalizedPowerW ?? w.avgPowerW ?? 0;
    if (np <= 0) continue;
    if (w.durationSec >= 3600 && np > bestImpliedFtp) {
      bestImpliedFtp = Math.round(np);
      ftpSource = `${w.title} (${w.date}, ${Math.round(np)} W sur ${Math.round(w.durationSec / 60)}m)`;
    } else if (w.durationSec >= 1200 && Math.round(np * 0.95) > bestImpliedFtp) {
      bestImpliedFtp = Math.round(np * 0.95);
      ftpSource = `${w.title} (${w.date}, 95% de ${Math.round(np)} W)`;
    }
  }
  if (bestImpliedFtp >= profile.bikeLt2Watts + 6) {
    suggestions.push({
      metric: "FTP",
      currentValue: `${profile.bikeLt2Watts} W`,
      suggestedValue: `${bestImpliedFtp} W`,
      reason: `Performance récente : ${ftpSource}`,
    });
  }

  // 2. Running VDOT / LT2 suggestion from >= 5 km fast efforts
  let bestVdot = 0;
  let bestLt2 = profile.runLt2PaceSec;
  let runSource = "";
  for (const w of completed) {
    if (w.sport !== "run" || !w.distanceM || !w.durationSec || w.distanceM < 4800) continue;
    const est = estimateRunThresholdsFromRace(w.distanceM, w.durationSec);
    if (est.vdot > bestVdot) {
      bestVdot = est.vdot;
      bestLt2 = est.runLt2PaceSec;
      runSource = `${w.title} (${w.date}, ${(w.distanceM / 1000).toFixed(1)} km)`;
    }
  }
  if (bestVdot >= profile.vdot + 1.5) {
    suggestions.push({
      metric: "VDOT / LT2 Course",
      currentValue: `VDOT ${profile.vdot} (${formatPace(profile.runLt2PaceSec)})`,
      suggestedValue: `VDOT ${roundTo(bestVdot, 1)} (${formatPace(bestLt2)})`,
      reason: `Meilleure référence : ${runSource}`,
    });
  }

  return suggestions;
}

/**
 * Detects concurrent-training interference conflicts (±1 day) between high-intensity
 * endurance sessions (Z3 >= 10 min or TSS >= 75) and heavy strength sessions.
 */
export function detectInterferenceConflicts(
  workouts: WorkoutRow[]
): InterferenceConflict[] {
  const completed = workouts
    .filter((w) => w.status === "completed")
    .sort((a, b) => a.date.localeCompare(b.date));

  const intenseEndurance = completed.filter((w) => {
    if (w.sport !== "run" && w.sport !== "bike") return false;
    const a = parseAnalytics(w);
    return (a?.zoneSec.z3 ?? 0) >= 600 || (w.tss ?? 0) >= 75 || (w.intensityFactor ?? 0) >= 0.88;
  });

  const heavyStrength = completed.filter((w) => {
    if (w.sport !== "strength") return false;
    const a = parseAnalytics(w);
    return (a?.heavyStrengthSets ?? 0) >= 3 || (w.rpe ?? 0) >= 7 || /jambe|lourd|force|bas/i.test(w.title);
  });

  const conflicts: InterferenceConflict[] = [];
  for (const endu of intenseEndurance) {
    for (const str of heavyStrength) {
      const gap = Math.abs(diffDays(endu.date, str.date));
      if (gap <= 1) {
        conflicts.push({
          dateA: endu.date,
          titleA: endu.title,
          dateB: str.date,
          titleB: str.title,
          gapDays: gap,
          advice:
            gap === 0
              ? "Même jour : espacer d'au moins 6h et recharger en glucides entre les deux séances."
              : "Jours consécutifs (±1j) : surveiller la fatigue neuromusculaire et privilégier Z1 le lendemain.",
        });
      }
    }
  }
  return conflicts.slice(-8).reverse();
}
