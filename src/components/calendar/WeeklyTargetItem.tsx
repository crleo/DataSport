"use client";

import * as React from "react";
import { CalendarPlus, CheckCircle2, Circle, Link2, Trash2, Unlink } from "lucide-react";
import type { WeeklyTargetRow, WorkoutRow } from "@/db/schema";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { formatFrShortDay } from "@/lib/date";
import { cn, formatDuration } from "@/lib/utils";
import {
  assignTargetToDayAction,
  deleteWeeklyTargetAction,
  linkWorkoutToTargetAction,
  toggleTargetCompletedManualAction,
  unlinkTargetAction,
} from "@/actions/weekly-targets";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/select";
import { WorkoutStructureBars } from "./WorkoutStructureBars";

export function WeeklyTargetItem({
  target,
  matchedWorkout,
  unlinkedCompletedWorkouts,
  weekDates,
  onSelectWorkout,
}: {
  target: WeeklyTargetRow;
  matchedWorkout: WorkoutRow | null;
  unlinkedCompletedWorkouts: WorkoutRow[];
  weekDates: string[];
  onSelectWorkout: (w: WorkoutRow) => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const isDone = target.status === "completed";

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={cn(
        "rounded-lg border px-2.5 py-2 text-xs transition-colors space-y-1.5",
        isDone
          ? "border-emerald-500/25 bg-emerald-500/5"
          : "border-border bg-secondary/20"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => toggleTargetCompletedManualAction(target.id))}
            className="mt-0.5 text-muted-foreground hover:text-primary cursor-pointer shrink-0"
            aria-label={isDone ? "Marquer à faire" : "Valider manuellement"}
          >
            {isDone ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <Circle className="h-4 w-4" />
            )}
          </button>

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">
                {SPORT_LABELS[target.sport]}
              </Badge>
              <span
                className={cn(
                  "font-medium truncate",
                  isDone && "line-through text-muted-foreground"
                )}
              >
                {target.title}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              {target.plannedDurationSec && (
                <span>{formatDuration(target.plannedDurationSec)}</span>
              )}
              {target.plannedTss != null && (
                <span>{Math.round(target.plannedTss)} TSS</span>
              )}
              {target.structureJson && (
                <div className="w-16">
                  <WorkoutStructureBars structureJson={target.structureJson} compact />
                </div>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => deleteWeeklyTargetAction(target.id))}
          className="text-muted-foreground/70 hover:text-destructive cursor-pointer p-0.5 shrink-0"
          aria-label="Supprimer l'objectif"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {matchedWorkout ? (
        <div className="flex flex-wrap items-center justify-between gap-2 pl-6 pt-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => onSelectWorkout(matchedWorkout)}
            className="inline-flex items-center gap-1 text-emerald-400 hover:underline cursor-pointer truncate"
          >
            <Link2 className="h-3 w-3 shrink-0" />
            <span className="truncate">
              Validée par : {matchedWorkout.title} ({matchedWorkout.date})
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => unlinkTargetAction(target.id))}
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
          >
            <Unlink className="h-3 w-3" />
            Dissocier
          </button>
        </div>
      ) : !isDone ? (
        <div className="flex flex-wrap items-center gap-1.5 pl-6 pt-0.5">
          {unlinkedCompletedWorkouts.length > 0 && (
            <NativeSelect
              value=""
              disabled={busy}
              onChange={(e) => {
                if (e.target.value) {
                  void run(() => linkWorkoutToTargetAction(target.id, e.target.value));
                }
              }}
              className="h-7 w-auto max-w-[210px] text-[11px]"
              aria-label="Associer une séance importée"
            >
              <option value="">Associer une séance réalisée…</option>
              {unlinkedCompletedWorkouts.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.date.slice(5)} · {w.title} ({formatDuration(w.durationSec)})
                </option>
              ))}
            </NativeSelect>
          )}
          <div className="inline-flex items-center gap-1">
            <CalendarPlus className="h-3 w-3 text-muted-foreground shrink-0" />
            <NativeSelect
              value=""
              disabled={busy}
              onChange={(e) => {
                if (e.target.value) {
                  void run(() => assignTargetToDayAction(target.id, e.target.value));
                }
              }}
              className="h-7 w-auto text-[11px]"
              aria-label="Placer sur un jour"
            >
              <option value="">Placer un jour…</option>
              {weekDates.map((d) => {
                const f = formatFrShortDay(d);
                return (
                  <option key={d} value={d}>
                    {f.weekday} {f.dayNum}
                  </option>
                );
              })}
            </NativeSelect>
          </div>
        </div>
      ) : null}
    </div>
  );
}
