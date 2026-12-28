"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { WeeklyTargetRow, WorkoutRow, WorkoutTemplateRow } from "@/db/schema";
import { moveWorkoutDateAction } from "@/actions/workouts";
import { addDays } from "@/lib/date";
import { showToast } from "@/components/ui/toast";
import { WeekHeader } from "./WeekHeader";
import { MobileWeekRibbon } from "./MobileWeekRibbon";
import { CalendarDayColumn } from "./CalendarDayColumn";
import { WorkoutDetailSheet } from "./WorkoutDetailSheet";
import { WorkoutEditorDialog } from "./WorkoutEditorDialog";
import { WeeklyTargetsCard } from "./WeeklyTargetsCard";

export function CalendarBoard({
  weekDates,
  today,
  workouts,
  weeklyTargets,
  templates,
  dejByDate,
}: {
  weekDates: string[];
  today: string;
  workouts: WorkoutRow[];
  weeklyTargets: WeeklyTargetRow[];
  templates: WorkoutTemplateRow[];
  dejByDate: Record<string, number>;
}) {
  const router = useRouter();
  const [localWorkouts, setLocalWorkouts] = React.useState(workouts);
  const [selectedWorkout, setSelectedWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingWorkout, setEditingWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorDate, setEditorDate] = React.useState(today);
  const [dragOverDate, setDragOverDate] = React.useState<string | null>(null);
  const [mobileDay, setMobileDay] = React.useState(() =>
    weekDates.includes(today) ? today : weekDates[0]
  );
  const [mobileMode, setMobileMode] = React.useState<"day" | "week">("day");
  const swipeStart = React.useRef<{ x: number; y: number } | null>(null);

  React.useEffect(() => {
    setLocalWorkouts(workouts);
  }, [workouts]);

  React.useEffect(() => {
    setMobileDay(weekDates.includes(today) ? today : weekDates[0]);
  }, [weekDates, today]);

  const byDate = React.useMemo(() => {
    const map: Record<string, WorkoutRow[]> = {};
    for (const d of weekDates) map[d] = [];
    for (const w of localWorkouts) {
      if (map[w.date]) map[w.date].push(w);
    }
    return map;
  }, [weekDates, localWorkouts]);

  const totals = React.useMemo(() => {
    let dur = 0;
    let dist = 0;
    let elev = 0;
    let tss = 0;
    for (const w of localWorkouts) {
      if (w.status === "skipped") continue;
      dur += (w.status === "completed" ? w.durationSec : w.plannedDurationSec) ?? 0;
      dist += (w.status === "completed" ? w.distanceM : w.plannedDistanceM) ?? 0;
      elev += (w.status === "completed" ? w.elevationGainM : w.plannedElevationM) ?? 0;
      tss += (w.status === "completed" ? w.tss : w.plannedTss) ?? 0;
    }
    return { dur, dist, elev, tss };
  }, [localWorkouts]);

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

  async function handleDropWorkout(workoutId: string, targetDate: string) {
    setDragOverDate(null);
    const existing = localWorkouts.find((w) => w.id === workoutId);
    if (!existing || existing.date === targetDate) return;

    const prev = localWorkouts;
    setLocalWorkouts((list) =>
      list.map((w) => (w.id === workoutId ? { ...w, date: targetDate } : w))
    );
    const res = await moveWorkoutDateAction(workoutId, targetDate);
    showToast(res.message, res.ok ? "success" : "error");
    if (!res.ok) setLocalWorkouts(prev);
  }

  function onMobileTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    swipeStart.current = { x: t.clientX, y: t.clientY };
  }

  function onMobileTouchEnd(e: React.TouchEvent) {
    if (!swipeStart.current || mobileMode !== "day") return;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipeStart.current.x;
    const dy = Math.abs(t.clientY - swipeStart.current.y);
    swipeStart.current = null;
    if (Math.abs(dx) < 55 || dy > 48) return;

    const idx = weekDates.indexOf(mobileDay);
    if (dx < 0) {
      if (idx < weekDates.length - 1) setMobileDay(weekDates[idx + 1]);
      else router.push(`/calendar?week=${addDays(weekDates[0], 7)}`);
    } else {
      if (idx > 0) setMobileDay(weekDates[idx - 1]);
      else router.push(`/calendar?week=${addDays(weekDates[0], -7)}`);
    }
  }

  function renderColumn(date: string) {
    return (
      <CalendarDayColumn
        key={date}
        date={date}
        today={today}
        dayWorkouts={byDate[date] ?? []}
        dej={dejByDate[date]}
        isDropTarget={dragOverDate === date}
        onDragOverDate={(d) => dragOverDate !== d && setDragOverDate(d)}
        onDragLeaveDate={(d) => dragOverDate === d && setDragOverDate(null)}
        onDropWorkout={(id, d) => void handleDropWorkout(id, d)}
        onAddWorkout={openNew}
        onSelectWorkout={setSelectedWorkout}
      />
    );
  }

  const isCurrentWeek = weekDates.includes(today);

  return (
    <div className="space-y-4">
      <WeekHeader
        mondayIso={weekDates[0]}
        sundayIso={weekDates[6]}
        totalDurationSec={totals.dur}
        totalDistanceM={totals.dist}
        totalElevationM={totals.elev}
        totalTss={totals.tss}
        onCreateWorkout={() => openNew(isCurrentWeek ? today : mobileDay)}
      />

      <WeeklyTargetsCard
        weekStart={weekDates[0]}
        weekDates={weekDates}
        targets={weeklyTargets}
        workouts={localWorkouts}
        onSelectWorkout={setSelectedWorkout}
      />

      {/* Mobile: 7-day ribbon + swipeable day view */}
      <div className="md:hidden space-y-3" onTouchStart={onMobileTouchStart} onTouchEnd={onMobileTouchEnd}>
        <MobileWeekRibbon
          weekDates={weekDates}
          today={today}
          selectedDay={mobileDay}
          mode={mobileMode}
          byDate={byDate}
          onSelectDay={setMobileDay}
          onChangeMode={setMobileMode}
        />

        <div className="space-y-2.5">
          {mobileMode === "day"
            ? renderColumn(mobileDay)
            : weekDates.map((d) => renderColumn(d))}
        </div>
      </div>

      {/* Desktop: classic 7-column week board with drag & drop */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-7 gap-2.5">
        {weekDates.map((d) => renderColumn(d))}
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
