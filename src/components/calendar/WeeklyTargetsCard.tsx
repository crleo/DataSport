"use client";

import * as React from "react";
import { Check, Layers, Plus, Sparkles, X } from "lucide-react";
import type { WeeklyTargetRow, WorkoutRow } from "@/db/schema";
import { SPORT_LABELS, SPORT_VALUES, type SportType } from "@/lib/schemas/settings";
import { computeWeeklyMatchSuggestions } from "@/lib/calendar/weekly-matching";
import {
  addWeeklyTargetAction,
  dismissTargetSuggestionAction,
  linkWorkoutToTargetAction,
} from "@/actions/weekly-targets";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { WeeklyAdaptDialog } from "./WeeklyAdaptDialog";
import { WeeklyTargetItem } from "./WeeklyTargetItem";

export function WeeklyTargetsCard({
  weekStart,
  weekDates,
  targets,
  workouts,
  onSelectWorkout,
}: {
  weekStart: string;
  weekDates: string[];
  targets: WeeklyTargetRow[];
  workouts: WorkoutRow[];
  onSelectWorkout: (w: WorkoutRow) => void;
}) {
  const [adding, setAdding] = React.useState(false);
  const [sport, setSport] = React.useState<SportType>("run");
  const [title, setTitle] = React.useState("");
  const [durationMin, setDurationMin] = React.useState("50");
  const [saving, setSaving] = React.useState(false);

  const workoutsById = React.useMemo(
    () => new Map(workouts.map((w) => [w.id, w])),
    [workouts]
  );
  const targetsById = React.useMemo(
    () => new Map(targets.map((t) => [t.id, t])),
    [targets]
  );

  const unlinkedCompleted = React.useMemo(() => {
    const linked = new Set(
      targets.map((t) => t.matchedWorkoutId).filter((id): id is string => Boolean(id))
    );
    return workouts.filter((w) => w.status === "completed" && !linked.has(w.id));
  }, [workouts, targets]);

  const suggestions = React.useMemo(
    () => computeWeeklyMatchSuggestions(targets, workouts),
    [targets, workouts]
  );

  const completedCount = targets.filter((t) => t.status === "completed").length;
  const pct = targets.length > 0 ? Math.round((completedCount / targets.length) * 100) : 0;

  const sortedTargets = React.useMemo(
    () =>
      [...targets].sort((a, b) =>
        a.status === b.status
          ? a.createdAt.localeCompare(b.createdAt)
          : a.status === "pending"
            ? -1
            : 1
      ),
    [targets]
  );

  async function onAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const res = await addWeeklyTargetAction({
      weekStart,
      sport,
      title,
      plannedDurationMin: Number(durationMin) || 45,
    });
    setSaving(false);
    if (res.ok) {
      setTitle("");
      setAdding(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CardTitle className="flex items-center gap-1.5 text-sm">
              <Layers className="h-4 w-4 text-primary" />
              Lot de la semaine
            </CardTitle>
            {targets.length > 0 && (
              <span className="text-xs font-mono text-muted-foreground">
                {completedCount}/{targets.length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <WeeklyAdaptDialog weekStart={weekStart} />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              onClick={() => setAdding((v) => !v)}
            >
              <Plus className="h-3.5 w-3.5" />
              Objectif
            </Button>
          </div>
        </div>
        {targets.length > 0 && (
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-2.5 text-xs">
        {adding && (
          <form onSubmit={onAdd} className="grid gap-2 sm:grid-cols-12 items-center rounded-lg border border-border bg-secondary/20 p-2">
            <div className="sm:col-span-3">
              <NativeSelect value={sport} onChange={(e) => setSport(e.target.value as SportType)} className="h-8 text-xs">
                {SPORT_VALUES.map((s) => (
                  <option key={s} value={s}>{SPORT_LABELS[s]}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="sm:col-span-5">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ex. Sortie longue EF 1h15" className="h-8 text-xs" required />
            </div>
            <div className="sm:col-span-2 flex items-center gap-1">
              <Input type="number" min={10} max={360} value={durationMin} onChange={(e) => setDurationMin(e.target.value)} className="h-8 text-xs text-right font-mono" />
              <span className="text-[11px] text-muted-foreground">min</span>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" className="h-8 w-full" disabled={saving}>Ajouter</Button>
            </div>
          </form>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-1.5">
            {suggestions.map((s) => {
              const target = targetsById.get(s.targetId);
              const workout = workoutsById.get(s.workoutId);
              if (!target || !workout) return null;
              return (
                <div
                  key={`${s.targetId}-${s.workoutId}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2cc8c]/35 bg-[#e2cc8c]/8 px-2.5 py-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-foreground">
                      <Sparkles className="h-3.5 w-3.5 text-[#e2cc8c] shrink-0" />
                      <span className="truncate">
                        Séance importée « {workout.title} » → valider « {target.title} » ?
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground pl-5">
                      {workout.date} · {s.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 px-2.5 text-[11px]"
                      onClick={() => void linkWorkoutToTargetAction(s.targetId, s.workoutId)}
                    >
                      <Check className="h-3 w-3" />
                      Confirmer
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => void dismissTargetSuggestionAction(s.targetId, s.workoutId)}
                    >
                      <X className="h-3 w-3" />
                      Ignorer
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {sortedTargets.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            Aucun objectif flexible cette semaine. Ajoute tes séances à réaliser ou valide un plan depuis Prépa.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {sortedTargets.map((target) => (
              <WeeklyTargetItem
                key={target.id}
                target={target}
                matchedWorkout={
                  target.matchedWorkoutId
                    ? workoutsById.get(target.matchedWorkoutId) ?? null
                    : null
                }
                unlinkedCompletedWorkouts={unlinkedCompleted}
                weekDates={weekDates}
                onSelectWorkout={onSelectWorkout}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
