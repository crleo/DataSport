"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Check, CheckCircle2, Download, Plus, Sparkles, ChevronRight } from "lucide-react";
import type { WorkoutRow } from "@/db/schema";
import type { SportType } from "@/lib/schemas/settings";
import { completeWorkoutQuickAction } from "@/actions/workouts";
import { formatFrDateLabel } from "@/lib/date";
import { formatDuration, formatPace } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import { SPRING_SOFT } from "@/components/ui/motion-primitives";
import { SPORT_ACCENT } from "./sport-styles";
import { WorkoutStructureBars } from "./WorkoutStructureBars";

const HERO_GRADIENT: Record<SportType, string> = {
  run: "border-sky-500/35 from-sky-500/14 via-card to-cyan-500/8",
  bike: "border-emerald-500/35 from-emerald-500/14 via-card to-teal-500/8",
  swim: "border-cyan-500/35 from-cyan-500/14 via-card to-sky-500/8",
  strength: "border-amber-500/35 from-amber-500/14 via-card to-orange-500/8",
  mobility: "border-violet-500/35 from-violet-500/14 via-card to-fuchsia-500/8",
  other: "border-sky-500/30 from-sky-500/10 via-card to-emerald-500/6",
};

/**
 * Campus Coach-inspired hero card with dynamic sport aura,
 * visual Z1/Z2/Z3 intensity bars, spring feedback, and 1-tap completion.
 */
export function TodayHeroCard({
  today,
  todayWorkouts,
  onSelect,
  onCreateToday,
}: {
  today: string;
  todayWorkouts: WorkoutRow[];
  onSelect: (w: WorkoutRow) => void;
  onCreateToday: () => void;
}) {
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const primarySport: SportType = todayWorkouts[0]?.sport ?? "other";

  async function onQuickComplete(e: React.MouseEvent, w: WorkoutRow) {
    e.stopPropagation();
    setBusyId(w.id);
    const res = await completeWorkoutQuickAction(w.id);
    setBusyId(null);
    showToast(res.message, res.ok ? "success" : "error");
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_SOFT}
      className={`ds-surface rounded-2xl border bg-gradient-to-br p-3.5 sm:p-4 space-y-3 ${HERO_GRADIENT[primarySport]}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/18 border border-sky-400/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-300">
            <Sparkles className="h-3 w-3" />
            Aujourd&apos;hui
          </span>
          <span className="text-xs font-semibold text-muted-foreground truncate">
            {formatFrDateLabel(today)}
          </span>
        </div>
        <Button size="sm" variant="outline" onClick={onCreateToday} className="h-7 px-2.5 text-xs">
          <Plus className="h-3.5 w-3.5" />
          Séance
        </Button>
      </div>

      {todayWorkouts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card/65 px-3.5 py-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold">Journée repos</p>
            <p className="text-xs text-muted-foreground">
              Aucune séance prévue aujourd&apos;hui — profite pour récupérer.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {todayWorkouts.map((w) => {
            const accent = SPORT_ACCENT[w.sport];
            const isCompleted = w.status === "completed";
            const dur = isCompleted
              ? (w.durationSec ?? w.plannedDurationSec)
              : w.plannedDurationSec;
            const dist = isCompleted
              ? (w.distanceM ?? w.plannedDistanceM)
              : w.plannedDistanceM;
            const tss = isCompleted ? (w.tss ?? w.plannedTss) : w.plannedTss;

            return (
              <motion.div
                key={w.id}
                whileTap={{ scale: 0.985 }}
                onClick={() => onSelect(w)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onSelect(w);
                }}
                className={`rounded-xl border border-border border-l-4 ${accent.border} bg-card/90 p-3 space-y-2.5 cursor-pointer hover:border-foreground/25 transition-colors`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${accent.badge}`}>
                        {accent.short}
                      </span>
                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-500">
                          <CheckCircle2 className="h-3 w-3" /> Réalisée
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold leading-snug">{w.title}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                </div>

                <WorkoutStructureBars
                  structureJson={w.structureJson}
                  analyticsJson={w.analyticsJson}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
                    {dur ? <strong className="text-foreground">{formatDuration(dur)}</strong> : null}
                    {dist ? <span>{(dist / 1000).toFixed(1)} km</span> : null}
                    {w.sport === "run" && w.avgPaceSecKm ? (
                      <span>{formatPace(w.avgPaceSecKm)}</span>
                    ) : null}
                    {tss ? <span>{Math.round(tss)} TSS</span> : null}
                  </div>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {w.status === "planned" && (
                      <Button
                        size="sm"
                        className="h-7 px-2.5 text-[11px]"
                        disabled={busyId === w.id}
                        onClick={(e) => void onQuickComplete(e, w)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {busyId === w.id ? "..." : "Réalisée"}
                      </Button>
                    )}
                    <Button asChild size="sm" variant="outline" className="h-7 px-2 text-[11px]">
                      <a href={`/api/workouts/${w.id}/export-fit`} aria-label="Exporter .fit">
                        <Download className="h-3 w-3" />
                        .fit
                      </a>
                    </Button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
