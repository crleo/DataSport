import type { WeeklyTargetRow, WorkoutRow } from "@/db/schema";

export interface WeeklyMatchSuggestion {
  targetId: string;
  workoutId: string;
  score: number;
  reason: string;
}

function parseDismissedIds(json: string | null): Set<string> {
  if (!json) return new Set();
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? new Set(parsed.filter((v): v is string => typeof v === "string")) : new Set();
  } catch {
    return new Set();
  }
}

/**
 * Pure matching helper: suggests 1-to-1 associations between pending weekly targets
 * and unlinked completed workouts (Strava / Coros / FIT / manual) from the same week.
 * Never auto-validates — the UI presents each suggestion for 1-click user confirmation.
 */
export function computeWeeklyMatchSuggestions(
  targets: WeeklyTargetRow[],
  weekWorkouts: WorkoutRow[]
): WeeklyMatchSuggestion[] {
  const alreadyLinkedWorkoutIds = new Set(
    targets
      .map((t) => t.matchedWorkoutId)
      .filter((id): id is string => Boolean(id))
  );

  const availableWorkouts = weekWorkouts.filter(
    (w) => w.status === "completed" && !alreadyLinkedWorkoutIds.has(w.id)
  );
  const pendingTargets = targets.filter((t) => t.status === "pending");

  if (availableWorkouts.length === 0 || pendingTargets.length === 0) {
    return [];
  }

  const candidates: WeeklyMatchSuggestion[] = [];

  for (const target of pendingTargets) {
    const dismissed = parseDismissedIds(target.dismissedWorkoutIdsJson);
    const targetMin = target.plannedDurationSec ? target.plannedDurationSec / 60 : null;

    for (const workout of availableWorkouts) {
      if (dismissed.has(workout.id)) continue;
      if (workout.sport !== target.sport) continue;

      const actualSec = workout.movingDurationSec ?? workout.durationSec;
      const actualMin = actualSec ? actualSec / 60 : null;

      let score = 60;
      let reason = "Même discipline";

      if (targetMin && actualMin) {
        const diffMin = Math.abs(actualMin - targetMin);
        const relDiff = diffMin / Math.max(targetMin, 15);

        if (diffMin <= 10 || relDiff <= 0.15) {
          score = 96 - Math.round(relDiff * 20);
          reason = `Durée très proche (${Math.round(actualMin)} min vs ${Math.round(targetMin)} min)`;
        } else if (diffMin <= 22 || relDiff <= 0.35) {
          score = 82 - Math.round(relDiff * 25);
          reason = `Durée cohérente (${Math.round(actualMin)} min vs ${Math.round(targetMin)} min)`;
        } else if (relDiff <= 0.6) {
          score = 64 - Math.round(relDiff * 15);
          reason = `Même sport (${Math.round(actualMin)} min)`;
        } else {
          // Too far in duration, still allow weak suggestion only if nothing better
          score = 45;
          reason = `Même sport (${Math.round(actualMin)} min)`;
        }
      }

      if (workout.source === "strava" || workout.source === "fit") {
        score += 2;
      }

      candidates.push({
        targetId: target.id,
        workoutId: workout.id,
        score,
        reason,
      });
    }
  }

  // Greedy 1-to-1 assignment by highest score
  candidates.sort((a, b) => b.score - a.score);
  const usedTargets = new Set<string>();
  const usedWorkouts = new Set<string>();
  const assigned: WeeklyMatchSuggestion[] = [];

  for (const c of candidates) {
    if (usedTargets.has(c.targetId) || usedWorkouts.has(c.workoutId)) continue;
    usedTargets.add(c.targetId);
    usedWorkouts.add(c.workoutId);
    assigned.push(c);
  }

  return assigned;
}
