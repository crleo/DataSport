import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, GitCompareArrows, Sparkles } from "lucide-react";
import { getWorkoutAnalysisData } from "@/db/queries/workout-detail";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { formatFrDateLabel } from "@/lib/date";
import { formatDuration, formatPace } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SessionDiagnosisCard } from "@/components/workout-analysis/SessionDiagnosisCard";
import { SessionMetricsGrid } from "@/components/workout-analysis/SessionMetricsGrid";
import { WorkoutInteractiveAnalysis } from "@/components/workout-analysis/WorkoutInteractiveAnalysis";
import { SessionTssSelector } from "@/components/workout-analysis/SessionTssSelector";
import { RefreshStravaButton } from "@/components/workout-analysis/RefreshStravaButton";

export const dynamic = "force-dynamic";

export default async function WorkoutAnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getWorkoutAnalysisData(id);
  if (!data) notFound();

  const { workout, analytics, streams, autoSplits, autoIntervals, watchLaps, baseline28d, diagnosis } = data;
  const dur = workout.durationSec ?? workout.plannedDurationSec;
  const dist = workout.distanceM ?? workout.plannedDistanceM;
  const isStravaLinked = Boolean(workout.externalId?.startsWith("strava:"));

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="h-7 px-2 -ml-2 text-muted-foreground">
              <Link href="/calendar">
                <ArrowLeft className="h-3.5 w-3.5" />
                Retour
              </Link>
            </Button>
            <Badge>{SPORT_LABELS[workout.sport]}</Badge>
            <span className="text-xs text-muted-foreground">
              {formatFrDateLabel(workout.date)}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
            {workout.title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isStravaLinked && <RefreshStravaButton workoutId={workout.id} />}
          <Button asChild variant="outline" size="sm">
            <Link href={`/workouts/compare?a=${workout.id}`}>
              <GitCompareArrows className="h-3.5 w-3.5" />
              Comparer
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={`/coach?workoutId=${workout.id}`}>
              <Sparkles className="h-3.5 w-3.5 text-[#ebe0a8]" />
              Coach IA
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`/api/workouts/${workout.id}/export-fit`}>
              <Download className="h-3.5 w-3.5" />
              Export .fit
            </a>
          </Button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="matte-card rounded-2xl border border-border/90 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Durée</p>
          <p className="text-lg font-extrabold tabular-nums mt-0.5">{formatDuration(dur)}</p>
        </div>
        <div className="matte-card rounded-2xl border border-border/90 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Distance</p>
          <p className="text-lg font-extrabold tabular-nums mt-0.5">
            {dist ? `${(dist / 1000).toFixed(2)} km` : "—"}
          </p>
        </div>
        <div className="matte-card rounded-2xl border border-border/90 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {workout.sport === "run" ? "Allure / NGP" : "Puissance / NP"}
          </p>
          <p className="text-lg font-extrabold tabular-nums mt-0.5">
            {workout.sport === "run"
              ? workout.avgPaceSecKm
                ? formatPace(workout.avgPaceSecKm)
                : "—"
              : workout.normalizedPowerW || workout.avgPowerW
                ? `${Math.round(workout.normalizedPowerW ?? workout.avgPowerW ?? 0)} W`
                : "—"}
          </p>
        </div>
        <div className="matte-card rounded-2xl border border-border/90 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">FC moy / max</p>
          <p className="text-lg font-extrabold tabular-nums mt-0.5">
            {workout.avgHr ? `${Math.round(workout.avgHr)}` : "—"}
            {workout.maxHr ? <span className="text-xs font-medium text-muted-foreground"> / {Math.round(workout.maxHr)}</span> : null}
          </p>
        </div>
        <div className="matte-card rounded-2xl border border-border/90 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Charge / D+</p>
          <p className="text-lg font-extrabold tabular-nums mt-0.5">
            {workout.tss ? `${Math.round(workout.tss)} TSS` : "—"}
            {workout.elevationGainM ? (
              <span className="text-xs font-medium text-muted-foreground"> · {Math.round(workout.elevationGainM)}m</span>
            ) : null}
          </p>
        </div>
        <div className="matte-card rounded-2xl border border-border/90 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Calories (interne)</p>
          <p className="text-lg font-extrabold tabular-nums mt-0.5">
            {analytics.energy
              ? `${Math.round(analytics.energy.netKcal)} kcal`
              : workout.caloriesKcal
                ? `${Math.round(workout.caloriesKcal)} kcal`
                : "—"}
          </p>
          {analytics.energy && (
            <p className="text-[10px] text-muted-foreground truncate mt-0.5" title={analytics.energy.method}>
              Brut {Math.round(analytics.energy.grossKcal)} · {analytics.energy.method}
            </p>
          )}
        </div>
      </div>

      <SessionTssSelector
        workoutId={workout.id}
        currentTss={workout.tss}
        currentIf={workout.intensityFactor}
        activeSource={analytics.tssSource}
        candidates={analytics.tssCandidates}
      />

      <SessionDiagnosisCard diagnosis={diagnosis} analytics={analytics} />

      <SessionMetricsGrid workout={workout} analytics={analytics} baseline={baseline28d} />

      <WorkoutInteractiveAnalysis
        streams={streams}
        sport={workout.sport}
        durability={analytics.durability}
        decouplingPct={analytics.decouplingPct}
        watchLaps={watchLaps}
        autoSplits={autoSplits}
        autoIntervals={autoIntervals}
      />

      {workout.notes && (
        <div className="matte-card rounded-2xl border border-border/90 p-4 text-xs text-muted-foreground whitespace-pre-wrap">
          <p className="text-[10px] font-bold uppercase tracking-wider text-foreground mb-1">Notes</p>
          {workout.notes}
        </div>
      )}
    </div>
  );
}
