"use client";

import * as React from "react";
import Link from "next/link";
import { Activity, Check, Download, Pencil, Trash2 } from "lucide-react";
import type { WorkoutRow } from "@/db/schema";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import type { StrengthSet, WorkoutAnalyticsData, WorkoutStep } from "@/lib/schemas/workout";
import { completeWorkoutQuickAction, deleteWorkoutAction } from "@/actions/workouts";
import { formatDuration, formatPace } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { showToast } from "@/components/ui/toast";
import { WorkoutStreamChart } from "./WorkoutStreamChart";
import { WorkoutStructureBars } from "./WorkoutStructureBars";
import { WorkoutQuickMoveBar } from "./WorkoutQuickMoveBar";

function safeParse<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function WorkoutDetailSheet({
  workout,
  onClose,
  onEdit,
}: {
  workout: WorkoutRow | null;
  onClose: () => void;
  onEdit: (w: WorkoutRow) => void;
}) {
  const [deleting, setDeleting] = React.useState(false);
  const [completing, setCompleting] = React.useState(false);
  if (!workout) return null;

  const analytics = safeParse<WorkoutAnalyticsData>(workout.analyticsJson);
  const steps = safeParse<WorkoutStep[]>(workout.structureJson);
  const strength = safeParse<StrengthSet[]>(workout.strengthSetsJson);
  const totalZoneSec = analytics
    ? analytics.zoneSec.z1 + analytics.zoneSec.z2 + analytics.zoneSec.z3
    : 0;

  async function onDelete() {
    if (!workout) return;
    setDeleting(true);
    const res = await deleteWorkoutAction(workout.id);
    setDeleting(false);
    showToast(res.message, res.ok ? "info" : "error");
    onClose();
  }

  async function onQuickComplete() {
    if (!workout) return;
    setCompleting(true);
    const res = await completeWorkoutQuickAction(workout.id);
    setCompleting(false);
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) onClose();
  }

  const statusLabel =
    workout.status === "completed" ? "Réalisée" : workout.status === "skipped" ? "Annulée" : "Planifiée";

  return (
    <Sheet open={Boolean(workout)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge>{SPORT_LABELS[workout.sport]}</Badge>
            <Badge variant={workout.status === "completed" ? "success" : "secondary"}>{statusLabel}</Badge>
            <span className="text-xs text-muted-foreground">{workout.date}</span>
          </div>
          <SheetTitle>{workout.title}</SheetTitle>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">Durée</p>
            <p className="font-semibold text-sm">{formatDuration(workout.durationSec ?? workout.plannedDurationSec)}</p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">Distance</p>
            <p className="font-semibold text-sm">{((workout.distanceM ?? workout.plannedDistanceM ?? 0) / 1000).toFixed(1)} km</p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">TSS / IF</p>
            <p className="font-semibold text-sm">
              {Math.round(workout.tss ?? workout.plannedTss ?? 0)}
              {workout.intensityFactor ? ` (${workout.intensityFactor.toFixed(2)})` : ""}
            </p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">FC / Puiss. / Allure</p>
            <p className="font-semibold text-sm">
              {workout.avgHr ? `${Math.round(workout.avgHr)} bpm` : "—"}
              {workout.normalizedPowerW ? ` · ${Math.round(workout.normalizedPowerW)}W` : ""}
              {workout.sport === "run" && workout.avgPaceSecKm ? ` · ${formatPace(workout.avgPaceSecKm)}` : ""}
            </p>
          </div>
        </div>
        {(analytics?.energy || workout.caloriesKcal) && (
          <div className="rounded-lg border border-border/80 bg-secondary/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-muted-foreground">
              {analytics?.energy ? analytics.energy.method : "Calories estimées"}
            </span>
            <span className="font-semibold tabular-nums">
              {analytics?.energy
                ? `${Math.round(analytics.energy.netKcal)} kcal net (brut ${Math.round(analytics.energy.grossKcal)})`
                : `${Math.round(workout.caloriesKcal ?? 0)} kcal`}
            </span>
          </div>
        )}

        {analytics && totalZoneSec > 0 && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-semibold">Distribution 3 Zones ({analytics.zoneSource})</span>
              {analytics.decouplingPct != null && (
                <span className="text-muted-foreground">
                  Découplage : <strong>{analytics.decouplingPct}%</strong>
                </span>
              )}
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-secondary">
              <div className="bg-[#6fb89c]" style={{ width: `${(analytics.zoneSec.z1 / totalZoneSec) * 100}%` }} title={`Z1: ${formatDuration(analytics.zoneSec.z1)}`} />
              <div className="bg-[#e2cc8c]" style={{ width: `${(analytics.zoneSec.z2 / totalZoneSec) * 100}%` }} title={`Z2: ${formatDuration(analytics.zoneSec.z2)}`} />
              <div className="bg-[#df7a88]" style={{ width: `${(analytics.zoneSec.z3 / totalZoneSec) * 100}%` }} title={`Z3: ${formatDuration(analytics.zoneSec.z3)}`} />
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>Z1 {Math.round((analytics.zoneSec.z1 / totalZoneSec) * 100)}%</span>
              <span>Z2 {Math.round((analytics.zoneSec.z2 / totalZoneSec) * 100)}%</span>
              <span>Z3 {Math.round((analytics.zoneSec.z3 / totalZoneSec) * 100)}%</span>
            </div>
          </div>
        )}

        {steps && steps.length > 0 && (
          <div className="space-y-2 text-xs">
            <p className="font-semibold">Structure prévue</p>
            <div className="rounded-lg border border-border p-3 bg-secondary/25">
              <WorkoutStructureBars structureJson={workout.structureJson} />
            </div>
            <ul className="space-y-1 rounded-lg border border-border p-2.5 bg-secondary/20">
              {steps.map((s, i) =>
                s.type === "repeat" ? (
                  <li key={i}>
                    <strong>{s.repeats}×</strong> (
                    {s.steps
                      .map(
                        (sub) =>
                          `${sub.label ?? sub.type} ${formatDuration(sub.durationSec)} ${sub.targetZone}`
                      )
                      .join(" + ")}
                    )
                  </li>
                ) : (
                  <li key={i}>
                    {s.label ?? s.type} · {formatDuration(s.durationSec)} ·{" "}
                    <strong>{s.targetZone}</strong>
                  </li>
                )
              )}
            </ul>
          </div>
        )}

        {strength && strength.length > 0 && (
          <div className="space-y-1 text-xs">
            <p className="font-semibold">
              Musculation ({analytics?.mechanicalTonnageKg ?? 0} kg tonnage)
            </p>
            <ul className="space-y-1 rounded-lg border border-border p-2.5">
              {strength.map((s, i) => (
                <li key={i} className="flex justify-between">
                  <span>{s.exercise}</span>
                  <span className="text-muted-foreground">
                    {s.sets}×{s.reps} @ {s.loadKg} kg
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {workout.status === "completed" && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold">Séries temporelles</p>
            <WorkoutStreamChart workoutId={workout.id} />
          </div>
        )}

        {workout.notes && (
          <p className="text-xs text-muted-foreground whitespace-pre-wrap border-t border-border pt-3">
            {workout.notes}
          </p>
        )}

        <WorkoutQuickMoveBar
          workoutId={workout.id}
          currentDate={workout.date}
          onMoved={onClose}
        />

        <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-border">
          <Button variant="destructive" size="sm" onClick={onDelete} disabled={deleting}>
            <Trash2 className="h-3.5 w-3.5" />
            Supprimer
          </Button>
          <div className="flex flex-wrap gap-2">
            {workout.status === "completed" && (
              <Button asChild size="sm" variant="default">
                <Link href={`/workouts/${workout.id}`} onClick={onClose}>
                  <Activity className="h-3.5 w-3.5" />
                  Analyse complète
                </Link>
              </Button>
            )}
            {workout.status === "planned" && (
              <Button size="sm" variant="secondary" onClick={onQuickComplete} disabled={completing}>
                <Check className="h-3.5 w-3.5" />
                {completing ? "..." : "Réalisée"}
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <a href={`/api/workouts/${workout.id}/export-fit`}>
                <Download className="h-3.5 w-3.5" />
                .fit
              </a>
            </Button>
            <Button size="sm" variant="outline" onClick={() => onEdit(workout)}>
              <Pencil className="h-3.5 w-3.5" />
              Modifier
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
