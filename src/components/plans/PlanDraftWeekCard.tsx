"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import {
  PURPOSE_META,
  type RichPlanSession,
  type WeeklyPlanMetric,
} from "@/lib/training/plan-types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { WorkoutStructureBars } from "@/components/calendar/WorkoutStructureBars";

export function PlanDraftWeekCard({
  weekIndex,
  weekStart,
  sessions,
  metric,
  onUpdateSession,
  onRemoveSession,
}: {
  weekIndex: number;
  weekStart: string;
  sessions: RichPlanSession[];
  metric?: WeeklyPlanMetric;
  onUpdateSession: (id: string, patch: Partial<RichPlanSession>) => void;
  onRemoveSession: (id: string) => void;
}) {
  const hours =
    Math.round((sessions.reduce((acc, s) => acc + s.plannedDurationMin, 0) / 60) * 10) / 10;
  const tss = sessions.reduce((acc, s) => acc + s.plannedTss, 0);

  return (
    <div className="rounded-lg border border-border bg-card p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
        <span className="font-semibold text-foreground">
          Semaine {weekIndex + 1} · {weekStart}
          {metric ? ` — ${metric.blockName}` : ""}
        </span>
        <span className="font-mono">
          {sessions.length} séances · {hours}h · {tss} TSS
          {metric
            ? ` · Z1/Z2/Z3 ${metric.zonePct.z1}/${metric.zonePct.z2}/${metric.zonePct.z3}%`
            : ""}
        </span>
      </div>

      <div className="space-y-1.5">
        {sessions.map((s) => {
          const pMeta = PURPOSE_META[s.purposeCategory];
          return (
            <div
              key={s.id}
              className="rounded-md border border-border/70 bg-secondary/20 px-2.5 py-2 space-y-1"
            >
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <Badge variant="outline" className="shrink-0 text-[10px]">
                  {SPORT_LABELS[s.sport]}
                </Badge>
                {pMeta && (
                  <span
                    className={cn(
                      "shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-medium",
                      pMeta.badgeClass
                    )}
                  >
                    {pMeta.shortLabel}
                  </span>
                )}
                <Input
                  value={s.title}
                  onChange={(e) => onUpdateSession(s.id, { title: e.target.value })}
                  className="h-7 flex-1 min-w-[140px] text-xs"
                />
                <div className="flex items-center gap-1.5 shrink-0">
                  <Input
                    type="number"
                    min={10}
                    max={360}
                    value={s.plannedDurationMin}
                    onChange={(e) =>
                      onUpdateSession(s.id, {
                        plannedDurationMin: Math.max(10, Number(e.target.value) || 30),
                      })
                    }
                    className="h-7 w-16 text-xs text-right font-mono"
                  />
                  <span className="text-[11px] text-muted-foreground">min</span>
                  {s.structure && s.structure.length > 0 && (
                    <div className="hidden sm:block w-16">
                      <WorkoutStructureBars structureJson={JSON.stringify(s.structure)} compact />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveSession(s.id)}
                    className="text-muted-foreground hover:text-destructive cursor-pointer p-1"
                    aria-label="Retirer cette séance"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                <strong className="text-foreground/90">But :</strong> {s.purposeExplanation}
                {s.notes ? ` · ${s.notes}` : ""}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
