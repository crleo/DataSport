"use client";

import * as React from "react";
import { CalendarDays } from "lucide-react";
import { moveWorkoutDateAction } from "@/actions/workouts";
import { addDays } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";

/** 1-tap reschedule bar inside WorkoutDetailSheet (Hier / Demain / +7j / Date). */
export function WorkoutQuickMoveBar({
  workoutId,
  currentDate,
  onMoved,
}: {
  workoutId: string;
  currentDate: string;
  onMoved: () => void;
}) {
  const [date, setDate] = React.useState(currentDate);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    setDate(currentDate);
  }, [currentDate]);

  async function moveTo(targetDate: string) {
    if (!targetDate || targetDate === currentDate) return;
    setBusy(true);
    const res = await moveWorkoutDateAction(workoutId, targetDate);
    setBusy(false);
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) onMoved();
  }

  return (
    <div className="rounded-xl border border-border/80 bg-secondary/30 p-2.5 space-y-2">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
        <CalendarDays className="h-3.5 w-3.5 text-[#7f6eb8] dark:text-[#c4b5fd]" />
        <span>Déplacer rapidement</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void moveTo(addDays(currentDate, -1))}
          className="h-7 px-2.5 text-[11px]"
        >
          −1 jour
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void moveTo(addDays(currentDate, 1))}
          className="h-7 px-2.5 text-[11px]"
        >
          +1 jour
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void moveTo(addDays(currentDate, 7))}
          className="h-7 px-2.5 text-[11px]"
        >
          +7 jours
        </Button>
        <Input
          type="date"
          value={date}
          disabled={busy}
          onChange={(e) => {
            setDate(e.target.value);
            if (e.target.value) void moveTo(e.target.value);
          }}
          className="h-7 w-auto flex-1 min-w-[130px] text-[11px] px-2"
          aria-label="Choisir une nouvelle date"
        />
      </div>
    </div>
  );
}
