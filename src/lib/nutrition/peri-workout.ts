import type { WorkoutRow } from "@/db/schema";
import { roundTo } from "@/lib/utils";

export interface PeriWorkoutPlan {
  hasTraining: boolean;
  totalDurationMin: number;
  preCarbsG: number;
  intraCarbsGPerHour: number;
  intraTotalCarbsG: number;
  hydrationMlPerHour: number;
  postCarbsG: number;
  postProteinG: number;
  advice: string;
}

/**
 * Generates an evidence-based peri-workout fueling protocol for the day's sessions
 * (Jeukendrup / Burke endurance nutrition guidelines).
 */
export function computePeriWorkoutProtocol(
  workouts: WorkoutRow[],
  weightKg: number
): PeriWorkoutPlan {
  const active = workouts.filter((w) => w.status !== "skipped");
  const totalSec = active.reduce(
    (sum, w) =>
      sum +
      ((w.status === "completed" ? w.durationSec : w.plannedDurationSec) ?? 0),
    0
  );
  const totalDurationMin = Math.round(totalSec / 60);

  if (totalDurationMin < 20) {
    return {
      hasTraining: false,
      totalDurationMin: 0,
      preCarbsG: 0,
      intraCarbsGPerHour: 0,
      intraTotalCarbsG: 0,
      hydrationMlPerHour: 0,
      postCarbsG: 0,
      postProteinG: 0,
      advice: "Journée de repos ou très légère : privilégiez des repas équilibrés sans apport intra-effort.",
    };
  }

  const maxSessionMin = Math.max(
    ...active.map(
      (w) =>
        Math.round(
          ((w.status === "completed" ? w.durationSec : w.plannedDurationSec) ?? 0) / 60
        )
    )
  );
  const hasHighIntensity = active.some(
    (w) => (w.intensityFactor ?? 0) >= 0.85 || (w.rpe ?? 0) >= 7 || (w.tss ?? w.plannedTss ?? 0) >= 75
  );

  let intraCarbsGPerHour = 0;
  if (maxSessionMin >= 150) intraCarbsGPerHour = 80;
  else if (maxSessionMin >= 90) intraCarbsGPerHour = 60;
  else if (maxSessionMin >= 60 || hasHighIntensity) intraCarbsGPerHour = 35;

  const intraTotalCarbsG = Math.round((intraCarbsGPerHour * maxSessionMin) / 60);
  const preCarbsG = Math.round(weightKg * (maxSessionMin >= 90 ? 1.5 : 1.0));
  const hydrationMlPerHour = maxSessionMin >= 90 ? 700 : 550;
  const postCarbsG = Math.round(weightKg * (maxSessionMin >= 90 ? 1.1 : 0.8));
  const postProteinG = roundTo(weightKg * 0.35, 0);

  const advice =
    maxSessionMin >= 120
      ? "Sortie longue : visez un mix glucose/fructose (2:1 ou 1:0.8) dès les 30 premières minutes et recharge glycogénique rapide dans l'heure post-séance."
      : hasHighIntensity
        ? "Séance intense : arrivez avec réserves glycogéniques pleines (collation 1h30–2h avant) et apportez protéines + glucides en récupération."
        : "Séance modérée : hydratation régulière, apport glucidique léger si > 60 min.";

  return {
    hasTraining: true,
    totalDurationMin,
    preCarbsG,
    intraCarbsGPerHour,
    intraTotalCarbsG,
    hydrationMlPerHour,
    postCarbsG,
    postProteinG,
    advice,
  };
}
