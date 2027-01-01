import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";

export interface SessionDynamicsSummary {
  avgStepLengthM?: number | null;
  avgVerticalOscCm?: number | null;
  avgVerticalRatioPct?: number | null;
  avgGctMs?: number | null;
  avgGctBalancePct?: number | null;
  avgLrBalancePct?: number | null;
  avgTempC?: number | null;
  totalStrides?: number | null;
}

export interface ParsedActivity {
  sport: SportType;
  date: string; // YYYY-MM-DD
  startedAt: string | null; // ISO UTC
  title: string;
  durationSec: number;
  movingDurationSec: number | null;
  distanceM: number | null;
  elevationGainM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgPowerW: number | null;
  workKj: number | null;
  avgCadence: number | null;
  caloriesKcal: number | null;
  streams: WorkoutStreamsData | null;
  sessionDynamics?: SessionDynamicsSummary | null;
}

export function mapRawSport(raw: string | number | undefined | null): SportType {
  const s = String(raw ?? "").toLowerCase();
  if (s.includes("run") || s.includes("trail") || s.includes("jog")) return "run";
  if (
    s.includes("cycl") ||
    s.includes("bik") ||
    s.includes("ride") ||
    s.includes("virtualride")
  ) {
    return "bike";
  }
  if (s.includes("swim")) return "swim";
  if (
    s.includes("weight") ||
    s.includes("strength") ||
    s.includes("training") ||
    s.includes("crossfit")
  ) {
    return "strength";
  }
  if (s.includes("yoga") || s.includes("stretch") || s.includes("mobil")) {
    return "mobility";
  }
  return "other";
}
