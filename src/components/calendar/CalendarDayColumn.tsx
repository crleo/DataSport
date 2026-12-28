"use client";

import Link from "next/link";
import { Flame, Plus } from "lucide-react";
import type { WorkoutRow } from "@/db/schema";
import { formatFrShortDay } from "@/lib/date";
import { cn } from "@/lib/utils";
import { WorkoutCard } from "./WorkoutCard";

export function CalendarDayColumn({
  date,
  today,
  dayWorkouts,
  dej,
  isDropTarget,
  onDragOverDate,
  onDragLeaveDate,
  onDropWorkout,
  onAddWorkout,
  onSelectWorkout,
}: {
  date: string;
  today: string;
  dayWorkouts: WorkoutRow[];
  dej?: number;
  isDropTarget: boolean;
  onDragOverDate: (date: string) => void;
  onDragLeaveDate: (date: string) => void;
  onDropWorkout: (workoutId: string, date: string) => void;
  onAddWorkout: (date: string) => void;
  onSelectWorkout: (w: WorkoutRow) => void;
}) {
  const { weekday, dayNum, month } = formatFrShortDay(date);
  const isToday = date === today;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        onDragOverDate(date);
      }}
      onDragLeave={() => onDragLeaveDate(date)}
      onDrop={(e) => {
        e.preventDefault();
        const workoutId = e.dataTransfer.getData("text/plain");
        if (workoutId) onDropWorkout(workoutId, date);
      }}
      className={cn(
        "matte-card flex flex-col rounded-2xl border p-2.5 min-h-[146px] space-y-2 transition-all",
        isDropTarget
          ? "border-[#c4b5fd] ring-2 ring-[#c4b5fd]/40 bg-[#c4b5fd]/10"
          : isToday
            ? "border-[#c4b5fd]/55 ring-1 ring-[#c4b5fd]/20"
            : "border-border/90"
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-baseline gap-1.5">
          <span
            className={cn(
              "text-xs font-bold uppercase",
              isToday ? "text-[#6d5ca6] dark:text-[#c4b5fd]" : "text-muted-foreground"
            )}
          >
            {weekday}
          </span>
          <span className="text-sm font-bold tabular-nums">{dayNum}</span>
          <span className="text-[11px] text-muted-foreground">{month}</span>
        </div>
        <button
          type="button"
          onClick={() => onAddWorkout(date)}
          className="tactile rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
          aria-label={`Ajouter une séance le ${date}`}
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {dej != null && (
        <Link
          href={`/nutrition?date=${date}`}
          className="tactile inline-flex items-center gap-1 self-start rounded-full bg-[#ebe0a8]/18 px-2 py-0.5 text-[11px] font-semibold text-[#8a6d1f] dark:text-[#ebe0a8] hover:bg-[#ebe0a8]/28"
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
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", w.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onClick={() => onSelectWorkout(w)}
            />
          ))
        )}
      </div>
    </div>
  );
}
