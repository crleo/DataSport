"use client";

import * as React from "react";
import Link from "next/link";
import { Flame, Plus } from "lucide-react";
import type { WeeklyTargetRow, WorkoutRow, WorkoutTemplateRow } from "@/db/schema";
import { formatFrShortDay } from "@/lib/date";
import { cn } from "@/lib/utils";
import { WeekHeader } from "./WeekHeader";
import { TodayHeroCard } from "./TodayHeroCard";
import { MobileWeekRibbon } from "./MobileWeekRibbon";
import { WorkoutCard } from "./WorkoutCard";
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
  const [selectedWorkout, setSelectedWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingWorkout, setEditingWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorDate, setEditorDate] = React.useState(today);
  const [mobileDay, setMobileDay] = React.useState(() =>
    weekDates.includes(today) ? today : weekDates[0]
  );
  const [mobileMode, setMobileMode] = React.useState<"day" | "week">("day");

  React.useEffect(() => {
    setMobileDay(weekDates.includes(today) ? today : weekDates[0]);
  }, [weekDates, today]);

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

  function renderDayColumn(date: string) {
    const { weekday, dayNum, month } = formatFrShortDay(date);
    const isToday = date === today;
    const dayWorkouts = byDate[date] ?? [];
    const dej = dejByDate[date];

    return (
      <div
        key={date}
        className={cn(
          "flex flex-col rounded-xl border bg-card/70 p-2.5 min-h-[140px] space-y-2",
          isToday ? "border-[#c4b5fd]/50 ring-1 ring-[#c4b5fd]/20" : "border-border"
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
            <span className="text-sm font-semibold tabular-nums">{dayNum}</span>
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
            className="inline-flex items-center gap-1 self-start rounded-md bg-orange-500/12 px-1.5 py-0.5 text-[11px] font-medium text-orange-600 dark:text-orange-300 hover:bg-orange-500/20 transition-colors"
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
              <WorkoutCard key={w.id} workout={w} onClick={() => setSelectedWorkout(w)} />
            ))
          )}
        </div>
      </div>
    );
  }

  const isCurrentWeek = weekDates.includes(today);

  return (
    <div className="space-y-4">
      {isCurrentWeek && (
        <TodayHeroCard
          today={today}
          todayWorkouts={byDate[today] ?? []}
          onSelect={setSelectedWorkout}
          onCreateToday={() => openNew(today)}
        />
      )}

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
        workouts={workouts}
        onSelectWorkout={setSelectedWorkout}
      />

      {/* Mobile: clickable 7-day ribbon + Jour / Semaine switch */}
      <div className="md:hidden space-y-3">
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
            ? renderDayColumn(mobileDay)
            : weekDates.map((d) => renderDayColumn(d))}
        </div>
      </div>

      {/* Desktop: classic 7-column week board */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-7 gap-2.5">
        {weekDates.map((d) => renderDayColumn(d))}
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
