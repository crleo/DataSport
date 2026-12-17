import crypto from "node:crypto";
import type { WorkoutRow } from "@/db/schema";
import type { ParsedActivity } from "./types";

export function computeFileHash(buffer: Uint8Array): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Checks if `incoming` is a duplicate of an already-completed workout on the same day
 * (e.g., Strava sync vs Coros .fit import):
 * - Same fileHash or same externalId
 * - Same sport & startedAt within ±5 minutes
 * - Same sport & duration within ±5% (and distance within ±5% if both present)
 */
export function findDuplicateWorkout(
  incoming: ParsedActivity,
  sameDayWorkouts: WorkoutRow[],
  options?: { fileHash?: string | null; externalId?: string | null }
): WorkoutRow | null {
  for (const w of sameDayWorkouts) {
    if (options?.fileHash && w.fileHash === options.fileHash) return w;
    if (options?.externalId && w.externalId === options.externalId) return w;
    if (w.status !== "completed" || w.sport !== incoming.sport) continue;

    if (incoming.startedAt && w.startedAt) {
      const diffMs = Math.abs(
        Date.parse(incoming.startedAt) - Date.parse(w.startedAt)
      );
      if (Number.isFinite(diffMs) && diffMs <= 5 * 60 * 1000) {
        return w;
      }
    }

    if (w.durationSec && incoming.durationSec > 0) {
      const durRatio =
        Math.abs(w.durationSec - incoming.durationSec) /
        Math.max(w.durationSec, incoming.durationSec);
      if (durRatio <= 0.05) {
        if (w.distanceM && incoming.distanceM) {
          const distRatio =
            Math.abs(w.distanceM - incoming.distanceM) /
            Math.max(w.distanceM, incoming.distanceM);
          if (distRatio <= 0.05) return w;
        } else {
          return w;
        }
      }
    }
  }
  return null;
}

/**
 * Automatic planned <-> completed reconciliation:
 * If EXACTLY ONE `planned` workout exists on the same date & sport, return it for merging.
 */
export function findPlannedMatch(
  incoming: ParsedActivity,
  sameDayWorkouts: WorkoutRow[]
): WorkoutRow | null {
  const candidates = sameDayWorkouts.filter(
    (w) => w.status === "planned" && w.sport === incoming.sport
  );
  return candidates.length === 1 ? candidates[0] : null;
}
