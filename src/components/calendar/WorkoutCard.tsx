"use client";

import { CheckCircle2, Clock, CircleDashed } from "lucide-react";
import type { WorkoutRow } from "@/db/schema";
import { formatDuration, formatPace } from "@/lib/utils";
import { SPORT_ACCENT } from "./sport-styles";
import { WorkoutStructureBars } from "./WorkoutStructureBars";

export function WorkoutCard({
  workout,
  onClick,
  draggable = false,
  onDragStart,
}: {
  workout: WorkoutRow;
  onClick: () => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
}) {
  const accent = SPORT_ACCENT[workout.sport];
  const isCompleted = workout.status === "completed";
  const dur = isCompleted
    ? (workout.durationSec ?? workout.plannedDurationSec)
    : workout.plannedDurationSec;
  const dist = isCompleted
    ? (workout.distanceM ?? workout.plannedDistanceM)
    : workout.plannedDistanceM;
  const tss = isCompleted
    ? (workout.tss ?? workout.plannedTss)
    : workout.plannedTss;

  return (
    <button
      type="button"
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
      className={`tactile w-full text-left rounded-xl border border-border/90 border-l-4 ${accent.border} bg-card p-2.5 hover:bg-secondary/60 hover:border-foreground/20 cursor-pointer space-y-1.5 ${
        draggable ? "active:cursor-grabbing" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-1.5">
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${accent.badge}`}>
          {accent.short}
        </span>
        {isCompleted ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-[#80c4a8] shrink-0" />
        ) : workout.status === "skipped" ? (
          <CircleDashed className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        ) : (
          <Clock className="h-3.5 w-3.5 text-[#ebe0a8] shrink-0" />
        )}
      </div>

      <p className="text-xs font-semibold leading-snug line-clamp-2">
        {workout.title}
      </p>

      <WorkoutStructureBars
        structureJson={workout.structureJson}
        analyticsJson={workout.analyticsJson}
        compact
      />

      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
        {dur ? <span>{formatDuration(dur)}</span> : null}
        {dist ? <span>{(dist / 1000).toFixed(1)} km</span> : null}
        {workout.sport === "run" && workout.avgPaceSecKm ? (
          <span>{formatPace(workout.avgPaceSecKm)}</span>
        ) : null}
        {workout.sport === "bike" && (workout.normalizedPowerW || workout.avgPowerW) ? (
          <span>{Math.round(workout.normalizedPowerW ?? workout.avgPowerW ?? 0)} W</span>
        ) : null}
        {tss ? (
          <span className="font-semibold text-foreground">{Math.round(tss)} TSS</span>
        ) : null}
      </div>
    </button>
  );
}
