"use client";

import * as React from "react";
import { Check, RefreshCw, Trash2, X } from "lucide-react";
import type { GeneratedPlanDraft } from "@/lib/ai/plan-generator";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WorkoutStructureBars } from "@/components/calendar/WorkoutStructureBars";

export function PlanDraftPreview({
  draft,
  modelUsed,
  saving,
  regenerating,
  onChangeDraft,
  onRefuse,
  onRegenerate,
  onSaveDraft,
}: {
  draft: GeneratedPlanDraft;
  modelUsed: string | null;
  saving: boolean;
  regenerating: boolean;
  onChangeDraft: (next: GeneratedPlanDraft) => void;
  onRefuse: () => void;
  onRegenerate: () => void;
  onSaveDraft: () => void;
}) {
  const groupedByWeek = React.useMemo(() => {
    const map = new Map<string, GeneratedPlanDraft["sessions"]>();
    for (const s of draft.sessions) {
      const list = map.get(s.weekStart) ?? [];
      list.push(s);
      map.set(s.weekStart, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [draft.sessions]);

  function updateSession(
    id: string,
    patch: Partial<GeneratedPlanDraft["sessions"][number]>
  ) {
    onChangeDraft({
      ...draft,
      sessions: draft.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  }

  function removeSession(id: string) {
    onChangeDraft({
      ...draft,
      sessions: draft.sessions.filter((s) => s.id !== id),
    });
  }

  return (
    <div className="space-y-3 rounded-lg border border-primary/30 bg-secondary/20 p-3 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-sm text-foreground">
              Proposition : {draft.planName}
            </span>
            <Badge variant="outline">
              {draft.isFlexible ? "Lots flexibles / sem." : "Jours datés"}
            </Badge>
            {modelUsed && (
              <span className="text-[10px] text-muted-foreground font-mono">
                {modelUsed}
              </span>
            )}
          </div>
          {draft.summary && (
            <p className="text-muted-foreground leading-relaxed">{draft.summary}</p>
          )}
        </div>
      </div>

      {draft.blocks.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {draft.blocks.map((b, i) => (
            <span
              key={`${b.name}-${i}`}
              className="rounded-md border border-border bg-card px-2 py-1 text-[11px]"
            >
              <strong className="text-foreground">{b.name}</strong>{" "}
              <span className="text-muted-foreground">
                ({b.startDate} → {b.endDate} · ~{b.targetWeeklyTss} TSS/s)
              </span>
            </span>
          ))}
        </div>
      )}

      <div className="max-h-[420px] overflow-y-auto space-y-2.5 pr-1">
        {groupedByWeek.map(([weekStart, sessions], idx) => (
          <div
            key={weekStart}
            className="rounded-lg border border-border bg-card p-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground">
                Semaine {idx + 1} · {weekStart}
              </span>
              <span className="font-mono">
                {sessions.length} séance(s) ·{" "}
                {Math.round(
                  sessions.reduce((acc, s) => acc + s.plannedDurationMin, 0) / 60 * 10
                ) / 10}
                h · {sessions.reduce((acc, s) => acc + s.plannedTss, 0)} TSS
              </span>
            </div>

            <div className="space-y-1.5">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-md border border-border/70 bg-secondary/20 px-2 py-1.5"
                >
                  <Badge variant="outline" className="shrink-0 text-[10px]">
                    {SPORT_LABELS[s.sport]}
                  </Badge>
                  <Input
                    value={s.title}
                    onChange={(e) => updateSession(s.id, { title: e.target.value })}
                    className="h-7 flex-1 min-w-[140px] text-xs"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Input
                      type="number"
                      min={10}
                      max={360}
                      value={s.plannedDurationMin}
                      onChange={(e) =>
                        updateSession(s.id, {
                          plannedDurationMin: Math.max(10, Number(e.target.value) || 30),
                        })
                      }
                      className="h-7 w-16 text-xs text-right font-mono"
                    />
                    <span className="text-[11px] text-muted-foreground">min</span>
                    {s.structure && s.structure.length > 0 && (
                      <div className="hidden sm:block w-16">
                        <WorkoutStructureBars
                          structureJson={JSON.stringify(s.structure)}
                          compact
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => removeSession(s.id)}
                      className="text-muted-foreground hover:text-destructive cursor-pointer p-1"
                      aria-label="Retirer cette séance"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1 border-t border-border">
        <Button type="button" size="sm" variant="ghost" onClick={onRefuse} disabled={saving}>
          <X className="h-3.5 w-3.5" />
          Refuser
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onRegenerate}
          disabled={saving || regenerating}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Regénérer
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onSaveDraft}
          disabled={saving || draft.sessions.length === 0}
        >
          <Check className="h-3.5 w-3.5" />
          {saving ? "Enregistrement..." : "Accepter et enregistrer"}
        </Button>
      </div>
    </div>
  );
}
