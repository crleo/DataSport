"use client";

import * as React from "react";
import Link from "next/link";
import { Flame, Plus } from "lucide-react";
import type { WorkoutRow, WorkoutTemplateRow } from "@/db/schema";
import { formatFrShortDay } from "@/lib/date";
import { cn } from "@/lib/utils";
import { WeekHeader } from "./WeekHeader";
import { WorkoutCard } from "./WorkoutCard";
import { WorkoutDetailSheet } from "./WorkoutDetailSheet";
import { WorkoutEditorDialog } from "./WorkoutEditorDialog";

export function CalendarBoard({
  weekDates,
  today,
  workouts,
  templates,
  dejByDate,
}: {
  weekDates: string[];
  today: string;
  workouts: WorkoutRow[];
  templates: WorkoutTemplateRow[];
  dejByDate: Record<string, number>;
}) {
  const [selectedWorkout, setSelectedWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingWorkout, setEditingWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorDate, setEditorDate] = React.useState(today);

  const byDate = React.useMemo(() => {
    const map: Record<string, WorkoutRow[]> = {};
    for (const d of weekDates) map[d] = [];
    for (const w of workouts) {
      if (map[w.date]) map[w.date].push(w);
    }
    return map;
  }, [weekDates, workouts]);

  const totals = React.useMemo(() => {
    let dur = 0;
    let dist = 0;
    let elev = 0;
    let tss = 0;
    for (const w of workouts) {
      if (w.status === "skipped") continue;
      dur += (w.status === "completed" ? w.durationSec : w.plannedDurationSec) ?? 0;
      dist += (w.status === "completed" ? w.distanceM : w.plannedDistanceM) ?? 0;
      elev += (w.status === "completed" ? w.elevationGainM : w.plannedElevationM) ?? 0;
      tss += (w.status === "completed" ? w.tss : w.plannedTss) ?? 0;
    }
    return { dur, dist, elev, tss };
  }, [workouts]);

  function openNew(date: string) {
    setEditingWorkout(null);
    setEditorDate(date);
    setEditorOpen(true);
  }

  function openEdit(w: WorkoutRow) {
    setSelectedWorkout(null);
    setEditingWorkout(w);
    setEditorDate(w.date);
    setEditorOpen(true);
  }

  return (
    <div className="space-y-4">
      <WeekHeader
        mondayIso={weekDates[0]}
        sundayIso={weekDates[6]}
        totalDurationSec={totals.dur}
        totalDistanceM={totals.dist}
        totalElevationM={totals.elev}
        totalTss={totals.tss}
        onCreateWorkout={() => openNew(today)}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
        {weekDates.map((date) => {
          const { weekday, dayNum, month } = formatFrShortDay(date);
          const isToday = date === today;
          const dayWorkouts = byDate[date] ?? [];
          const dej = dejByDate[date];

          return (
            <div
              key={date}
              className={cn(
                "flex flex-col rounded-xl border bg-card/70 p-2.5 min-h-[150px] space-y-2",
                isToday ? "border-primary ring-1 ring-primary/30" : "border-border"
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={cn(
                      "text-xs font-bold uppercase",
                      isToday ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    {weekday}
                  </span>
                  <span className="text-sm font-semibold">{dayNum}</span>
                  <span className="text-[11px] text-muted-foreground">{month}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openNew(date)}
                  className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                  aria-label={`Ajouter une séance le ${date}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              {dej != null && (
                <Link
                  href={`/nutrition?date=${date}`}
                  className="inline-flex items-center gap-1 self-start rounded-md bg-orange-500/10 px-1.5 py-0.5 text-[11px] font-medium text-orange-700 dark:text-orange-300 hover:bg-orange-500/20 transition-colors"
                >
                  <Flame className="h-3 w-3" />
                  {Math.round(dej)} kcal
                </Link>
              )}

              <div className="flex-1 space-y-1.5">
                {dayWorkouts.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground/60 pt-2">Repos</p>
                ) : (
                  dayWorkouts.map((w) => (
                    <WorkoutCard
                      key={w.id}
                      workout={w}
                      onClick={() => setSelectedWorkout(w)}
                    />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <WorkoutDetailSheet
        workout={selectedWorkout}
        onClose={() => setSelectedWorkout(null)}
        onEdit={openEdit}
      />

      <WorkoutEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        defaultDate={editorDate}
        workout={editingWorkout}
        templates={templates}
      />
    </div>
  );
}
