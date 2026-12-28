import Link from "next/link";
import type { DailyWellnessRow, WorkoutRow } from "@/db/schema";
import { RingGauge } from "@/components/ui/ring-gauge";
import { Card, CardContent } from "@/components/ui/card";

function computeRecoveryScore(w: DailyWellnessRow | null): number | null {
  if (!w) return null;
  let score = 50;
  let weightSum = 0;
  let weighted = 0;

  if (w.sleepDurationMin != null) {
    const sleepPct = Math.min(100, (w.sleepDurationMin / 480) * 100);
    weighted += sleepPct * 0.35;
    weightSum += 0.35;
  }
  if (w.sleepQuality != null) {
    weighted += (w.sleepQuality / 5) * 100 * 0.2;
    weightSum += 0.2;
  }
  if (w.energy != null) {
    weighted += (w.energy / 5) * 100 * 0.25;
    weightSum += 0.25;
  }
  if (w.soreness != null) {
    // Low soreness (1) = high recovery (100), high soreness (5) = low recovery (20)
    weighted += ((6 - w.soreness) / 5) * 100 * 0.2;
    weightSum += 0.2;
  }
  if (weightSum > 0) score = Math.round(weighted / weightSum);
  return Math.max(0, Math.min(100, score));
}

/** Whoop-inspired 3-ring top telemetry strip for the Calendar home page. */
export function WhoopDailyRings({
  todayWellness,
  weekWorkouts,
  todayDej,
  todayIntake,
  today,
}: {
  todayWellness: DailyWellnessRow | null;
  weekWorkouts: WorkoutRow[];
  todayDej: number | null;
  todayIntake: number;
  today: string;
}) {
  const recovery = computeRecoveryScore(todayWellness);
  const completedTss = Math.round(
    weekWorkouts
      .filter((w) => w.status === "completed")
      .reduce((s, w) => s + (w.tss ?? w.plannedTss ?? 0), 0)
  );
  const plannedTss = Math.round(
    weekWorkouts
      .filter((w) => w.status !== "skipped")
      .reduce((s, w) => s + (w.plannedTss ?? w.tss ?? 0), 0)
  );
  const strainTarget = Math.max(200, plannedTss);
  const dejVal = todayDej ? Math.round(todayDej) : 0;

  return (
    <Card className="matte-hero">
      <CardContent className="p-3.5 sm:p-5 grid grid-cols-3 gap-2 sm:gap-4 items-center">
        <RingGauge
          value={recovery ?? 0}
          max={100}
          size={94}
          strokeWidth={7.5}
          valueText={recovery != null ? `${recovery}%` : "—"}
          sublabel={
            todayWellness?.hrvMs
              ? `HRV ${Math.round(todayWellness.hrvMs)}`
              : "Check-in"
          }
          label="Récupération"
          tone={
            recovery == null
              ? "neutral"
              : recovery >= 67
                ? "good"
                : recovery >= 34
                  ? "warn"
                  : "alert"
          }
        />

        <Link href="/analytics" className="tactile flex justify-center rounded-2xl py-1">
          <RingGauge
            value={completedTss}
            max={strainTarget}
            size={94}
            strokeWidth={7.5}
            valueText={`${completedTss}`}
            sublabel={`/ ${strainTarget} TSS`}
            label="Charge sem."
            tone={completedTss > strainTarget * 1.15 ? "warn" : "neutral"}
          />
        </Link>

        <Link href={`/nutrition?date=${today}`} className="tactile flex justify-center rounded-2xl py-1">
          <RingGauge
            value={todayIntake}
            max={Math.max(1, dejVal)}
            size={94}
            strokeWidth={7.5}
            valueText={dejVal > 0 ? `${dejVal}` : "—"}
            sublabel={`${Math.round(todayIntake)} kcal`}
            label="DEJ Jour"
            tone={
              dejVal > 0 && todayIntake >= dejVal * 0.85 && todayIntake <= dejVal * 1.12
                ? "good"
                : "yellow"
            }
          />
        </Link>
      </CardContent>
    </Card>
  );
}
