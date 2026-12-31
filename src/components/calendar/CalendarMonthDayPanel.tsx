"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import type { WorkoutRow } from "@/db/schema";
import { formatDuration } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SPORT_ACCENT } from "./sport-styles";

export function CalendarMonthDayPanel({
  selectedDay,
  workouts,
  onAddWorkout,
  onSelectWorkout,
}: {
  selectedDay: string;
  workouts: WorkoutRow[];
  onAddWorkout: (date: string) => void;
  onSelectWorkout: (w: WorkoutRow) => void;
}) {
  return (
    <div className="matte-card rounded-2xl border border-border/90 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold">
          Séances du {selectedDay} ({workouts.length})
        </p>
        <div className="flex items-center gap-1.5">
          <Button asChild size="sm" variant="ghost" className="h-7 text-xs">
            <Link href={`/calendar?week=${selectedDay}`}>Voir la semaine</Link>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            onClick={() => onAddWorkout(selectedDay)}
          >
            <Plus className="h-3.5 w-3.5" />
            Ajouter
          </Button>
        </div>
      </div>

      {workouts.length === 0 ? (
        <p className="text-xs text-muted-foreground">Aucune séance ce jour.</p>
      ) : (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {workouts.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onSelectWorkout(w)}
              className="flex items-center justify-between rounded-xl border border-border bg-secondary/35 px-3 py-2 text-left text-xs hover:border-[#c4b5fd]/45 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="font-semibold truncate">{w.title}</p>
                <p className="text-[10.5px] text-muted-foreground">
                  {SPORT_ACCENT[w.sport].short} ·{" "}
                  {formatDuration(w.durationSec ?? w.plannedDurationSec)}
                  {w.tss ? ` · ${Math.round(w.tss)} TSS` : ""}
                </p>
              </div>
              <span
                className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${SPORT_ACCENT[w.sport].badge}`}
              >
                {w.status === "completed" ? "Fait" : w.status === "skipped" ? "Sauté" : "Prévu"}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
