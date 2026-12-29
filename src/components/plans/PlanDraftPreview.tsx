"use client";

import * as React from "react";
import { Check, RefreshCw, Sparkles, X } from "lucide-react";
import {
  TRAINING_METHOD_LABELS,
  VOLUME_FOCUS_LABELS,
  type RichPlanDraft,
  type RichPlanSession,
} from "@/lib/training/plan-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PlanChartsPanel } from "./PlanChartsPanel";
import { PlanDraftWeekCard } from "./PlanDraftWeekCard";
import { PlanExportButtons } from "./PlanExportButtons";

export function PlanDraftPreview({
  draft,
  modelUsed,
  saving,
  regenerating,
  refining,
  refineFeedback,
  onChangeDraft,
  onRefuse,
  onRegenerate,
  onRefineWithAi,
  onSaveDraft,
}: {
  draft: RichPlanDraft;
  modelUsed: string | null;
  saving: boolean;
  regenerating: boolean;
  refining: boolean;
  refineFeedback?: { ok: boolean; text: string } | null;
  onChangeDraft: (next: RichPlanDraft) => void;
  onRefuse: () => void;
  onRegenerate: () => void;
  onRefineWithAi: () => void;
  onSaveDraft: () => void;
}) {
  const groupedByWeek = React.useMemo(() => {
    const map = new Map<string, RichPlanSession[]>();
    for (const s of draft.sessions) {
      const list = map.get(s.weekStart) ?? [];
      list.push(s);
      map.set(s.weekStart, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [draft.sessions]);

  function updateSession(id: string, patch: Partial<RichPlanSession>) {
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
    <div className="space-y-4 rounded-xl border border-primary/35 bg-secondary/15 p-3.5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-sm text-foreground">
              Aperçu : {draft.planName}
            </span>
            <Badge variant="outline">{TRAINING_METHOD_LABELS[draft.metadata.method]}</Badge>
            <Badge variant="outline">{VOLUME_FOCUS_LABELS[draft.metadata.volumeFocus]}</Badge>
            {modelUsed && (
              <span className="text-[10px] text-muted-foreground font-mono">{modelUsed}</span>
            )}
          </div>
          <p className="text-muted-foreground leading-relaxed">
            {draft.metadata.planObjectiveText}
          </p>
        </div>
        <PlanExportButtons draft={draft} />
      </div>

      <div className="grid gap-2 md:grid-cols-2 rounded-lg border border-border bg-card/70 p-2.5 text-[11px]">
        <div>
          <p className="font-semibold text-foreground mb-0.5">Méthodologie &amp; Calibrage</p>
          <p className="text-muted-foreground leading-relaxed">
            {draft.metadata.methodologyExplanation} {draft.metadata.calibrationSummary}
          </p>
        </div>
        <div>
          <p className="font-semibold text-foreground mb-0.5">Zones de référence utilisées</p>
          <p className="text-muted-foreground font-mono text-[10.5px] leading-relaxed">
            {draft.metadata.zoneReferenceText}
          </p>
        </div>
      </div>

      <PlanChartsPanel metrics={draft.metadata.weeklyMetrics} compact />

      {draft.blocks.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {draft.blocks.map((b, i) => (
            <div key={`${b.name}-${i}`} className="rounded-lg border border-border bg-card p-2 space-y-0.5">
              <div className="flex items-center justify-between gap-1">
                <strong className="text-foreground text-[11px]">{b.name}</strong>
                <span className="text-[10px] text-muted-foreground font-mono">
                  ~{b.targetWeeklyTss} TSS/s
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground">
                {b.startDate} → {b.endDate}
              </p>
              <p className="text-[10.5px] text-muted-foreground/90 leading-snug">
                {b.objectiveText}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="max-h-[460px] overflow-y-auto space-y-2.5 pr-1">
        {groupedByWeek.map(([weekStart, sessions], idx) => (
          <PlanDraftWeekCard
            key={weekStart}
            weekIndex={idx}
            weekStart={weekStart}
            sessions={sessions}
            metric={draft.metadata.weeklyMetrics[idx]}
            onUpdateSession={updateSession}
            onRemoveSession={removeSession}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRefineWithAi}
            disabled={saving || regenerating || refining}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#e2cc8c]" />
            {refining ? "Affinage IA en cours..." : "Affiner / enrichir avec l'IA"}
          </Button>
          {refineFeedback && (
            <span className={refineFeedback.ok ? "text-emerald-500 font-medium" : "text-destructive"}>
              {refineFeedback.text}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={onRefuse} disabled={saving}>
            <X className="h-3.5 w-3.5" />
            Refuser
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRegenerate}
            disabled={saving || regenerating || refining}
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
    </div>
  );
}
