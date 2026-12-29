"use client";

import * as React from "react";
import { Archive, CheckCircle2, Plus, Trash2 } from "lucide-react";
import type { PlanBlockRow, PlanWorkoutRow, TrainingPlanRow } from "@/db/schema";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import {
  TRAINING_METHOD_LABELS,
  VOLUME_FOCUS_LABELS,
  type PlanMetadataSnapshot,
} from "@/lib/training/plan-types";
import {
  addPlanBlockAction,
  deletePlanBlockAction,
  deleteTrainingPlanAction,
  updatePlanStatusAction,
  validatePlanToCalendarAction,
} from "@/actions/plans";
import { addDays } from "@/lib/date";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { PlanExportButtons } from "./PlanExportButtons";
import { PlanWorkoutsCard } from "./PlanWorkoutsCard";

const PHASE_LABELS: Record<PlanBlockRow["phase"], string> = {
  base: "Base",
  build: "Développement",
  specific: "Spécifique",
  taper: "Affûtage",
  recovery: "Assimilation",
};

export function PlanDetailPanel({
  plan,
  blocks,
  planWorkouts,
  metadata,
  today,
}: {
  plan: TrainingPlanRow;
  blocks: PlanBlockRow[];
  planWorkouts: PlanWorkoutRow[];
  metadata?: PlanMetadataSnapshot | null;
  today: string;
}) {
  const [bName, setBName] = React.useState("Bloc Base");
  const [bPhase, setBPhase] = React.useState<PlanBlockRow["phase"]>("base");
  const [bStart, setBStart] = React.useState(today);
  const [bEnd, setBEnd] = React.useState(addDays(today, 21));
  const [bTss, setBTss] = React.useState("350");
  const [msg, setMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function onAddBlock(e: React.FormEvent) {
    e.preventDefault();
    const res = await addPlanBlockAction({
      planId: plan.id,
      name: bName,
      phase: bPhase,
      startDate: bStart,
      endDate: bEnd,
      targetWeeklyTss: Number(bTss) || 300,
    });
    setMsg(res.message);
  }

  async function onValidate() {
    setBusy(true);
    const res = await validatePlanToCalendarAction(plan.id);
    setMsg(res.message);
    setBusy(false);
  }

  const metaParts = [
    SPORT_LABELS[plan.sport],
    `Objectif ${plan.goalDate}`,
    plan.distanceKm ? `${plan.distanceKm} km` : null,
    plan.elevationGainM ? `${Math.round(plan.elevationGainM)}m D+` : null,
    plan.location || null,
    `${blocks.length} bloc(s)`,
    `${planWorkouts.length} séance(s)`,
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">{plan.name}</CardTitle>
              <Badge
                variant={
                  plan.status === "validated"
                    ? "success"
                    : plan.status === "archived"
                      ? "secondary"
                      : "warning"
                }
              >
                {plan.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">{metaParts.join(" · ")}</p>
            {metadata && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <Badge variant="outline">{TRAINING_METHOD_LABELS[metadata.method]}</Badge>
                <Badge variant="outline">{VOLUME_FOCUS_LABELS[metadata.volumeFocus]}</Badge>
                {metadata.triathlonFormat && (
                  <Badge variant="outline">Triathlon {metadata.triathlonFormat}</Badge>
                )}
              </div>
            )}
            {(metadata?.planObjectiveText || plan.notes) && (
              <p className="text-xs text-muted-foreground/90 max-w-2xl leading-relaxed">
                {metadata?.planObjectiveText ?? plan.notes}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <PlanExportButtons planId={plan.id} />
            <Button size="sm" onClick={onValidate} disabled={busy}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Valider → Lots / Calendrier
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void updatePlanStatusAction(plan.id, "archived")}
            >
              <Archive className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void deleteTrainingPlanAction(plan.id)}
            >
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        </CardHeader>
        {msg && (
          <CardContent className="pt-0">
            <p className="text-xs text-emerald-400 font-medium">{msg}</p>
          </CardContent>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Blocs d&apos;entraînement</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <form onSubmit={onAddBlock} className="grid gap-2 sm:grid-cols-12 items-end">
            <div className="sm:col-span-3 space-y-1">
              <Label>Nom</Label>
              <Input value={bName} onChange={(e) => setBName(e.target.value)} required />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Phase</Label>
              <NativeSelect
                value={bPhase}
                onChange={(e) => setBPhase(e.target.value as PlanBlockRow["phase"])}
              >
                {Object.entries(PHASE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Début</Label>
              <Input type="date" value={bStart} onChange={(e) => setBStart(e.target.value)} />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Fin</Label>
              <Input type="date" value={bEnd} onChange={(e) => setBEnd(e.target.value)} />
            </div>
            <div className="sm:col-span-1 space-y-1">
              <Label>TSS/s</Label>
              <Input type="number" value={bTss} onChange={(e) => setBTss(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" variant="outline" className="w-full">
                <Plus className="h-3.5 w-3.5" /> Bloc
              </Button>
            </div>
          </form>

          {blocks.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-3">
              {blocks.map((b) => (
                <div
                  key={b.id}
                  className="rounded-lg border border-border p-2.5 flex justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold">{b.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {PHASE_LABELS[b.phase]} · {b.startDate} → {b.endDate} ·{" "}
                      {b.targetWeeklyTss} TSS/s
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deletePlanBlockAction(b.id)}
                    className="text-muted-foreground hover:text-destructive cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <PlanWorkoutsCard
        planId={plan.id}
        defaultSport={plan.sport}
        blocks={blocks}
        planWorkouts={planWorkouts}
        today={today}
        onStatus={setMsg}
      />
    </div>
  );
}
