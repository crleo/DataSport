"use client";

import * as React from "react";
import type { DailyWellnessRow, InjuryLogRow, WorkoutRow, WorkoutTemplateRow } from "@/db/schema";
import { StaggerSection } from "@/components/ui/motion";
import { TodayHeroCard } from "@/components/calendar/TodayHeroCard";
import { WorkoutDetailSheet } from "@/components/calendar/WorkoutDetailSheet";
import { WorkoutEditorDialog } from "@/components/calendar/WorkoutEditorDialog";
import { WhoopDailyRings } from "@/components/calendar/WhoopDailyRings";
import { HomeCheckinSheet } from "./HomeCheckinSheet";
import { WeeklySummaryCard } from "./WeeklySummaryCard";
import { LastActivityCard } from "./LastActivityCard";

export function HomeDashboardClient({
  today,
  mondayLabel,
  todayWellness,
  weekWorkouts,
  todayWorkouts,
  todayDejKcal,
  todayIntakeKcal,
  lastActivity,
  lastActivitySparkline,
  templates,
  activeInjuries,
}: {
  today: string;
  mondayLabel: string;
  todayWellness: DailyWellnessRow | null;
  weekWorkouts: WorkoutRow[];
  todayWorkouts: WorkoutRow[];
  todayDejKcal: number | null;
  todayIntakeKcal: number;
  lastActivity: WorkoutRow | null;
  lastActivitySparkline: { points: number[]; metric: "hr" | "elev" | "pace" } | null;
  templates: WorkoutTemplateRow[];
  activeInjuries: InjuryLogRow[];
}) {
  const [selectedWorkout, setSelectedWorkout] = React.useState<WorkoutRow | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingWorkout, setEditingWorkout] = React.useState<WorkoutRow | null>(null);

  function openNewToday() {
    setEditingWorkout(null);
    setEditorOpen(true);
  }

  function openEdit(w: WorkoutRow) {
    setSelectedWorkout(null);
    setEditingWorkout(w);
    setEditorOpen(true);
  }

  return (
    <div className="space-y-4">
      <StaggerSection delay={0.02} className="space-y-2.5">
        <WhoopDailyRings
          todayWellness={todayWellness}
          weekWorkouts={weekWorkouts}
          todayDej={todayDejKcal}
          todayIntake={todayIntakeKcal}
          today={today}
        />
        <HomeCheckinSheet date={today} initial={todayWellness} initialInjuries={activeInjuries} />
      </StaggerSection>

      <StaggerSection delay={0.07}>
        <WeeklySummaryCard weekWorkouts={weekWorkouts} mondayLabel={mondayLabel} />
      </StaggerSection>

      <StaggerSection delay={0.12}>
        <TodayHeroCard
          today={today}
          todayWorkouts={todayWorkouts}
          onSelect={setSelectedWorkout}
          onCreateToday={openNewToday}
        />
      </StaggerSection>

      <StaggerSection delay={0.17}>
        <LastActivityCard
          workout={lastActivity}
          sparkline={lastActivitySparkline}
          onSelect={setSelectedWorkout}
        />
      </StaggerSection>

      <WorkoutDetailSheet
        workout={selectedWorkout}
        onClose={() => setSelectedWorkout(null)}
        onEdit={openEdit}
      />

      <WorkoutEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        defaultDate={editingWorkout?.date ?? today}
        workout={editingWorkout}
        templates={templates}
      />
    </div>
  );
}
