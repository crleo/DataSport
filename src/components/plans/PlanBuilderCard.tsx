"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Cpu } from "lucide-react";
import { saveGeneratedPlanDraftAction } from "@/actions/plans";
import { addDays, todayIso } from "@/lib/date";
import type {
  AthleteHistoryCalibration,
  RichPlanDraft,
  TrainingMethod,
  VolumeFocus,
} from "@/lib/training/plan-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { PlanSportConfigFields, type BuilderFormValues } from "./PlanSportConfigFields";
import { PlanMethodSelector } from "./PlanMethodSelector";
import { PlanDraftPreview } from "./PlanDraftPreview";

export function PlanBuilderCard({ calibration }: { calibration: AthleteHistoryCalibration }) {
  const router = useRouter();
  const [form, setForm] = React.useState<BuilderFormValues>({
    raceName: "",
    disciplineMode: "run_trail",
    triathlonFormat: "M",
    useFreeDuration: false,
    goalDate: addDays(todayIso(), 70),
    durationWeeks: "10",
    distanceKm: "21.1",
    elevationGainM: "",
    maxHoursPerWeek: "7",
    runSessions: "3",
    bikeSessions: "3",
    swimSessions: "2",
    strengthSessions: "1",
    crossTrainSessions: "1",
    crossTrainSport: "bike",
    useHistoryCalibration: true,
    isFlexible: true,
    setAsPrimaryGoal: true,
    constraints: "",
  });

  const [method, setMethod] = React.useState<TrainingMethod>("polarized");
  const [allowDoubleDay, setAllowDoubleDay] = React.useState(false);
  const [volumeFocus, setVolumeFocus] = React.useState<VolumeFocus>("balanced");
  const [generating, setGenerating] = React.useState(false);
  const [refining, setRefining] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [refineFeedback, setRefineFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [draft, setDraft] = React.useState<RichPlanDraft | null>(null);
  const [modelUsed, setModelUsed] = React.useState<string | null>(null);

  const patchForm = React.useCallback((patch: Partial<BuilderFormValues>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  }, []);

  async function generatePlan(e?: React.FormEvent) {
    e?.preventDefault();
    if (!form.raceName.trim()) return setError("Indique le nom de ton objectif ou de ton plan.");
    setGenerating(true);
    setError(null);
    try {
      const sport =
        form.disciplineMode === "triathlon" ? "other" : form.disciplineMode === "bike" ? "bike" : "run";
      const res = await fetch("/api/plans/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raceName: form.raceName.trim(),
          disciplineMode: form.disciplineMode,
          sport,
          goalDate: form.goalDate,
          durationWeeks: form.useFreeDuration ? Number(form.durationWeeks) || 10 : null,
          distanceKm: form.distanceKm ? Number(form.distanceKm) : null,
          elevationGainM: form.elevationGainM ? Number(form.elevationGainM) : null,
          triathlonFormat: form.disciplineMode === "triathlon" ? form.triathlonFormat : null,
          method,
          allowDoubleDay: method === "double_threshold" ? allowDoubleDay : undefined,
          volumeFocus,
          maxHoursPerWeek: Number(form.maxHoursPerWeek) || 7,
          runSessions: Number(form.runSessions) || 0,
          bikeSessions: Number(form.bikeSessions) || 0,
          swimSessions: Number(form.swimSessions) || 0,
          strengthSessions: Number(form.strengthSessions) || 0,
          crossTrainSessions: Number(form.crossTrainSessions) || 0,
          crossTrainSport: form.crossTrainSport,
          useHistoryCalibration: form.useHistoryCalibration,
          isFlexible: form.isFlexible,
          constraints: form.constraints.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Impossible de générer le plan.");
      } else {
        setDraft(json.draft as RichPlanDraft);
        setModelUsed(json.modelUsed ?? null);
      }
    } catch {
      setError("Erreur réseau lors de la génération.");
    } finally {
      setGenerating(false);
    }
  }

  async function onRefineWithAi() {
    if (!draft) return;
    setRefining(true);
    setError(null);
    setRefineFeedback(null);
    try {
      const res = await fetch("/api/plans/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, constraints: form.constraints.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        const msg = json.message ?? "Affinage IA impossible (vérifie ta clé dans Réglages).";
        setError(msg);
        setRefineFeedback({ ok: false, text: msg });
      } else {
        setDraft(json.draft as RichPlanDraft);
        setModelUsed(json.modelUsed ?? "Hybride Local + IA");
        setRefineFeedback({ ok: true, text: `Plan affiné (${json.modelUsed ?? "IA"}).` });
      }
    } catch {
      const msg = "Erreur réseau lors de l'affinage IA.";
      setError(msg);
      setRefineFeedback({ ok: false, text: msg });
    } finally {
      setRefining(false);
    }
  }

  async function onSaveDraft() {
    if (!draft) return;
    setSaving(true);
    setError(null);
    const res = await saveGeneratedPlanDraftAction({ ...draft, setAsPrimaryGoal: form.setAsPrimaryGoal });
    setSaving(false);
    if (!res.ok) return setError(res.message);
    setDraft(null);
    if (res.id) {
      router.push(`/plans?id=${res.id}`);
      router.refresh();
    }
  }

  const showFocus = form.disciplineMode === "triathlon" || Number(form.crossTrainSessions) > 0;

  return (
    <Card>
      <CardHeader className="pb-2.5">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Cpu className="h-4 w-4 text-primary" />
          Constructeur de plan physiologique (Zones athlète + Hybride IA)
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4 text-xs">
        <form onSubmit={generatePlan} className="space-y-4">
          <PlanSportConfigFields form={form} calibration={calibration} onPatch={patchForm} />

          <PlanMethodSelector
            method={method}
            allowDoubleDay={allowDoubleDay}
            volumeFocus={volumeFocus}
            showVolumeFocus={showFocus}
            onChangeMethod={setMethod}
            onChangeAllowDoubleDay={setAllowDoubleDay}
            onChangeVolumeFocus={setVolumeFocus}
          />

          <div className="space-y-1">
            <Label>Contraintes / objectif chrono (utilisé aussi par l&apos;affinage IA)</Label>
            <Input
              value={form.constraints}
              onChange={(e) => patchForm({ constraints: e.target.value })}
              placeholder="ex. Sub 1h30 au semi, tendinite Achille récente, sortie longue le dimanche matin..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-foreground">
              <input type="checkbox" checked={form.isFlexible} onChange={(e) => patchForm({ isFlexible: e.target.checked })} className="accent-primary" />
              Lots flexibles / semaine
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={form.setAsPrimaryGoal} onChange={(e) => patchForm({ setAsPrimaryGoal: e.target.checked })} className="accent-primary" />
              Définir comme objectif principal (J-XX)
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={generating}>
              <Cpu className="h-3.5 w-3.5" />
              {generating ? "Calcul du plan..." : "Générer le plan"}
            </Button>
            {error && <span className="text-destructive">{error}</span>}
          </div>
        </form>

        {draft && (
          <PlanDraftPreview
            draft={draft}
            modelUsed={modelUsed}
            saving={saving}
            regenerating={generating}
            refining={refining}
            refineFeedback={refineFeedback}
            onChangeDraft={setDraft}
            onRefuse={() => setDraft(null)}
            onRegenerate={() => void generatePlan()}
            onRefineWithAi={() => void onRefineWithAi()}
            onSaveDraft={() => void onSaveDraft()}
          />
        )}
      </CardContent>
    </Card>
  );
}
