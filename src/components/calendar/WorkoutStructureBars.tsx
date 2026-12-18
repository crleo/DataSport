"use client";

import type { LeafWorkoutStep, WorkoutAnalyticsData, WorkoutStep } from "@/lib/schemas/workout";

function safeParse<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function flattenSteps(steps: WorkoutStep[]): LeafWorkoutStep[] {
  const out: LeafWorkoutStep[] = [];
  for (const s of steps) {
    if (s.type === "repeat") {
      const reps = Math.min(20, Math.max(1, s.repeats));
      for (let i = 0; i < reps; i++) {
        out.push(...s.steps);
      }
    } else {
      out.push(s);
    }
  }
  return out;
}

const ZONE_BAR_STYLE = {
  Z1: { color: "bg-emerald-500/85", height: 42 },
  Z2: { color: "bg-amber-400/90", height: 72 },
  Z3: { color: "bg-rose-500/95", height: 100 },
} as const;

/**
 * Campus Coach-style visual intensity profile:
 * - Renders proportional Z1/Z2/Z3 step blocks when `structureJson` is defined.
 * - Falls back to a 3-zone color distribution bar from `analyticsJson` for completed sessions.
 */
export function WorkoutStructureBars({
  structureJson,
  analyticsJson,
  compact = false,
}: {
  structureJson?: string | null;
  analyticsJson?: string | null;
  compact?: boolean;
}) {
  const steps = safeParse<WorkoutStep[]>(structureJson);
  if (steps && steps.length > 0) {
    const flat = flattenSteps(steps).slice(0, 36);
    const totalWeight = flat.reduce((sum, b) => sum + Math.max(60, b.durationSec ?? 300), 0);

    return (
      <div
        className={`flex items-end gap-[2px] w-full ${compact ? "h-5" : "h-12"} pt-0.5`}
        aria-label="Profil d'intensité 3 zones"
      >
        {flat.map((b, idx) => {
          const w = Math.max(60, b.durationSec ?? 300);
          const pct = (w / totalWeight) * 100;
          const style = ZONE_BAR_STYLE[b.targetZone] ?? ZONE_BAR_STYLE.Z1;
          const h =
            b.type === "warmup" || b.type === "cooldown" || b.type === "recovery"
              ? Math.max(26, style.height - 14)
              : style.height;
          return (
            <div
              key={idx}
              style={{
                width: `${pct}%`,
                height: `${h}%`,
                animationDelay: `${Math.min(idx * 18, 220)}ms`,
              }}
              className={`ds-bar-grow rounded-t-[3px] min-w-[3px] ${style.color}`}
              title={`${b.label ?? b.type} · ${b.targetZone}`}
            />
          );
        })}
      </div>
    );
  }

  const analytics = safeParse<WorkoutAnalyticsData>(analyticsJson);
  if (analytics) {
    const total = analytics.zoneSec.z1 + analytics.zoneSec.z2 + analytics.zoneSec.z3;
    if (total > 0) {
      return (
        <div
          className={`flex w-full overflow-hidden rounded-full bg-secondary ${
            compact ? "h-1.5" : "h-2.5"
          }`}
          aria-label="Répartition 3 zones"
        >
          <div
            className="bg-emerald-500 transition-all"
            style={{ width: `${(analytics.zoneSec.z1 / total) * 100}%` }}
          />
          <div
            className="bg-amber-400 transition-all"
            style={{ width: `${(analytics.zoneSec.z2 / total) * 100}%` }}
          />
          <div
            className="bg-rose-500 transition-all"
            style={{ width: `${(analytics.zoneSec.z3 / total) * 100}%` }}
          />
        </div>
      );
    }
  }

  return null;
}
