"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { WorkoutRow, WorkoutTemplateRow } from "@/db/schema";
import type { MonthGridInfo } from "@/lib/date";
import { formatDuration } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SPORT_ACCENT } from "./sport-styles";
import { CalendarMonthDayPanel } from "./CalendarMonthDayPanel";
import { WorkoutDetailSheet } from "./WorkoutDetailSheet";
import { WorkoutEditorDialog } from "./WorkoutEditorDialog";

const WEEKDAY_HEADERS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function CalendarMonthGrid({
  month,
  today,
  workouts,
  wellnessDates,
  templates,
}: {
  month: MonthGridInfo;
  today: string;
  workouts: WorkoutRow[];
  wellnessDates: string[];
  templates: WorkoutTemplateRow[];
}) {
  const [selectedWorkout, setSelectedWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingWorkout, setEditingWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorDate, setEditorDate] = React.useState(today);
  const [selectedDay, setSelectedDay] = React.useState(() =>
    today.startsWith(month.monthKey) ? today : `${month.monthKey}-01`
  );

  const wellnessSet = React.useMemo(() => new Set(wellnessDates), [wellnessDates]);

  const byDate = React.useMemo(() => {
    const map: Record<string, WorkoutRow[]> = {};
    for (const w of workouts) {
      if (!map[w.date]) map[w.date] = [];
      map[w.date].push(w);
    }
    return map;
  }, [workouts]);

  const monthTotals = React.useMemo(() => {
    let dur = 0;
    let dist = 0;
    let tss = 0;
    let count = 0;
    for (const w of workouts) {
      if (!w.date.startsWith(month.monthKey) || w.status === "skipped") continue;
      count += 1;
      dur += (w.status === "completed" ? w.durationSec : w.plannedDurationSec) ?? 0;
      dist += (w.status === "completed" ? w.distanceM : w.plannedDistanceM) ?? 0;
      tss += (w.status === "completed" ? w.tss : w.plannedTss) ?? 0;
    }
    return { dur, dist, tss, count };
  }, [workouts, month.monthKey]);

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

  const selectedDayWorkouts = byDate[selectedDay] ?? [];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button asChild variant="outline" size="icon" className="h-8 w-8">
              <Link href={`/calendar?view=month&month=${month.prevMonth}`} aria-label="Mois précédent">
                <ChevronLeft className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={`/calendar?view=month&month=${today.slice(0, 7)}`}>Aujourd&apos;hui</Link>
            </Button>
            <Button asChild variant="outline" size="icon" className="h-8 w-8">
              <Link href={`/calendar?view=month&month=${month.nextMonth}`} aria-label="Mois suivant">
                <ChevronRight className="h-4 w-4" />
              </Link>
            </Button>
            <h1 className="ml-1 text-base sm:text-lg font-extrabold tracking-tight capitalize">
              {month.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-border p-0.5 text-xs">
              <Link href="/calendar" className="rounded-md px-2.5 py-1 text-muted-foreground hover:text-foreground">
                Semaine
              </Link>
              <span className="rounded-md bg-secondary px-2.5 py-1 font-semibold text-foreground">
                Mois
              </span>
            </div>
            <Button size="sm" onClick={() => openNew(selectedDay)}>
              <Plus className="h-4 w-4" />
              Séance
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>Séances : <strong className="text-foreground">{monthTotals.count}</strong></span>
          <span>Volume : <strong className="text-foreground">{formatDuration(monthTotals.dur)}</strong></span>
          <span>Distance : <strong className="text-foreground">{(monthTotals.dist / 1000).toFixed(1)} km</strong></span>
          <span>TSS : <strong className="text-foreground">{Math.round(monthTotals.tss)}</strong></span>
        </div>
      </div>

      <div className="matte-card rounded-2xl border border-border/90 overflow-hidden">
        <div className="grid grid-cols-7 lg:grid-cols-8 border-b border-border/80 bg-secondary/35 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
          {WEEKDAY_HEADERS.map((d) => (
            <div key={d} className="px-2 py-2 text-center">{d}</div>
          ))}
          <div className="hidden lg:block px-2 py-2 text-center">Total S.</div>
        </div>

        <div className="divide-y divide-border/70">
          {month.weeks.map((week) => {
            const weekWorkouts = week.flatMap((d) => byDate[d] ?? []).filter((w) => w.status !== "skipped");
            const weekTss = weekWorkouts.reduce((s, w) => s + ((w.status === "completed" ? w.tss : w.plannedTss) ?? 0), 0);
            const weekDur = weekWorkouts.reduce((s, w) => s + ((w.status === "completed" ? w.durationSec : w.plannedDurationSec) ?? 0), 0);

            return (
              <div key={week[0]} className="grid grid-cols-7 lg:grid-cols-8 divide-x divide-border/60">
                {week.map((date) => {
                  const inMonth = date.startsWith(month.monthKey);
                  const isToday = date === today;
                  const isSel = date === selectedDay;
                  const dayItems = byDate[date] ?? [];
                  return (
                    <div
                      key={date}
                      onClick={() => setSelectedDay(date)}
                      className={`min-h-[68px] md:min-h-[104px] p-1.5 flex flex-col gap-1 cursor-pointer transition-colors ${
                        !inMonth ? "opacity-40 bg-secondary/15" : ""
                      } ${isSel ? "bg-[#c4b5fd]/10" : "hover:bg-secondary/25"}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <Link
                          href={`/calendar?week=${date}`}
                          onClick={(e) => e.stopPropagation()}
                          className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                            isToday
                              ? "bg-[#c4b5fd] text-[#14121d]"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {Number(date.slice(8))}
                        </Link>
                        {wellnessSet.has(date) && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#80c4a8]" title="Check-in complété" />
                        )}
                      </div>

                      <div className="hidden md:flex flex-col gap-1 overflow-hidden">
                        {dayItems.slice(0, 3).map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedWorkout(w);
                            }}
                            className={`w-full truncate rounded-md px-1.5 py-0.5 text-left text-[10px] font-medium cursor-pointer ${
                              w.status === "completed"
                                ? SPORT_ACCENT[w.sport].badge
                                : "border border-dashed border-border text-muted-foreground"
                            }`}
                          >
                            {w.title}
                          </button>
                        ))}
                        {dayItems.length > 3 && (
                          <span className="text-[9.5px] text-muted-foreground px-1">+{dayItems.length - 3}</span>
                        )}
                      </div>

                      <div className="flex md:hidden flex-wrap gap-1 pt-0.5">
                        {dayItems.map((w) => (
                          <span
                            key={w.id}
                            className={`h-2 w-2 rounded-full ${SPORT_ACCENT[w.sport].dot} ${
                              w.status === "planned" ? "opacity-45" : ""
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}

                <div className="hidden lg:flex flex-col justify-center items-center p-2 text-[11px] bg-secondary/20 tabular-nums">
                  <span className="font-bold">{Math.round(weekTss)} TSS</span>
                  <span className="text-[10px] text-muted-foreground">{formatDuration(weekDur)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <CalendarMonthDayPanel
        selectedDay={selectedDay}
        workouts={selectedDayWorkouts}
        onAddWorkout={openNew}
        onSelectWorkout={setSelectedWorkout}
      />

      <WorkoutDetailSheet workout={selectedWorkout} onClose={() => setSelectedWorkout(null)} onEdit={openEdit} />
      <WorkoutEditorDialog open={editorOpen} onOpenChange={setEditorOpen} defaultDate={editorDate} workout={editingWorkout} templates={templates} />
    </div>
  );
}
