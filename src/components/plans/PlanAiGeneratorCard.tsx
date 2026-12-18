"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Cpu, Sparkles } from "lucide-react";
import type { GeneratedPlanDraft } from "@/lib/ai/plan-generator";
import type { RaceCatalogItem } from "@/lib/race/race-catalog";
import { SPORT_LABELS, SPORT_VALUES, type SportType } from "@/lib/schemas/settings";
import { saveGeneratedPlanDraftAction } from "@/actions/plans";
import { addDays, todayIso } from "@/lib/date";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { PlanDraftPreview } from "./PlanDraftPreview";

export function PlanAiGeneratorCard({
  selectedRace,
}: {
  selectedRace: RaceCatalogItem | null;
}) {
  const router = useRouter();
  const [engine, setEngine] = React.useState<"local" | "ai">("local");
  const [form, setForm] = React.useState({
    raceName: "",
    sport: "run" as SportType,
    goalDate: addDays(todayIso(), 63),
    distanceKm: "",
    elevationGainM: "",
    location: "",
    sessionsPerWeek: "4",
    maxHoursPerWeek: "6.5",
    includeStrength: true,
    includeCrossTraining: false,
    isFlexible: true,
    setAsPrimaryGoal: true,
    constraints: "",
  });

  const [generating, setGenerating] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<GeneratedPlanDraft | null>(null);
  const [modelUsed, setModelUsed] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!selectedRace) return;
    setForm((prev) => ({
      ...prev,
      raceName: selectedRace.name,
      sport: selectedRace.sport,
      goalDate: selectedRace.date,
      distanceKm: String(selectedRace.distanceKm),
      elevationGainM: selectedRace.elevationGainM > 0 ? String(selectedRace.elevationGainM) : "",
      location: selectedRace.location,
    }));
  }, [selectedRace]);

  const setField = <K extends keyof typeof form>(key: K, val: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  async function generatePlan(e?: React.FormEvent) {
    e?.preventDefault();
    if (!form.raceName.trim()) {
      setError("Indique une course ou sélectionne-la ci-dessus.");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch("/api/plans/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          engine,
          raceName: form.raceName.trim(),
          sport: form.sport,
          goalDate: form.goalDate,
          distanceKm: form.distanceKm ? Number(form.distanceKm) : null,
          elevationGainM: form.elevationGainM ? Number(form.elevationGainM) : null,
          location: form.location.trim() || null,
          sessionsPerWeek: Number(form.sessionsPerWeek) || 4,
          maxHoursPerWeek: Number(form.maxHoursPerWeek) || 6,
          includeStrength: form.includeStrength,
          includeCrossTraining: form.includeCrossTraining,
          isFlexible: form.isFlexible,
          constraints: form.constraints.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Impossible de générer le plan.");
      } else {
        setDraft(json.draft as GeneratedPlanDraft);
        setModelUsed(json.modelUsed ?? null);
      }
    } catch {
      setError("Erreur réseau lors de la génération.");
    } finally {
      setGenerating(false);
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

  return (
    <Card>
      <CardHeader className="pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            {engine === "local" ? (
              <Cpu className="h-4 w-4 text-primary" />
            ) : (
              <Sparkles className="h-4 w-4 text-[#e2cc8c]" />
            )}
            Générateur de plan structuré
          </CardTitle>
          <div className="inline-flex rounded-md border border-border bg-secondary/40 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setEngine("local")}
              className={cn(
                "rounded px-2.5 py-1 transition-colors cursor-pointer",
                engine === "local" ? "bg-card text-foreground font-medium" : "text-muted-foreground"
              )}
            >
              Moteur local (instantané)
            </button>
            <button
              type="button"
              onClick={() => setEngine("ai")}
              className={cn(
                "rounded px-2.5 py-1 transition-colors cursor-pointer",
                engine === "ai" ? "bg-card text-foreground font-medium" : "text-muted-foreground"
              )}
            >
              IA (Gemini / OpenAI)
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 text-xs">
        <form onSubmit={generatePlan} className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-5 space-y-1">
              <Label>Course cible</Label>
              <Input value={form.raceName} onChange={(e) => setField("raceName", e.target.value)} placeholder="ex. Semi-Marathon d'Annecy" required />
            </div>
            <div className="sm:col-span-3 space-y-1">
              <Label>Discipline</Label>
              <NativeSelect value={form.sport} onChange={(e) => setField("sport", e.target.value as SportType)}>
                {SPORT_VALUES.map((s) => (
                  <option key={s} value={s}>{SPORT_LABELS[s]}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Date</Label>
              <Input type="date" value={form.goalDate} onChange={(e) => setField("goalDate", e.target.value)} required />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Distance (km)</Label>
              <Input type="number" step="0.1" value={form.distanceKm} onChange={(e) => setField("distanceKm", e.target.value)} placeholder="21.1" />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-2 space-y-1">
              <Label>D+ (m)</Label>
              <Input type="number" value={form.elevationGainM} onChange={(e) => setField("elevationGainM", e.target.value)} placeholder="0" />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Séances / sem.</Label>
              <Input type="number" min={2} max={9} value={form.sessionsPerWeek} onChange={(e) => setField("sessionsPerWeek", e.target.value)} />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Volume max (h)</Label>
              <Input type="number" step="0.5" min={2} max={25} value={form.maxHoursPerWeek} onChange={(e) => setField("maxHoursPerWeek", e.target.value)} />
            </div>
            <div className="sm:col-span-6 space-y-1">
              <Label>Contraintes / objectif chrono (optionnel)</Label>
              <Input value={form.constraints} onChange={(e) => setField("constraints", e.target.value)} placeholder="ex. sub 1h30, genou sensible, sortie longue le week-end..." />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-foreground">
              <input type="checkbox" checked={form.isFlexible} onChange={(e) => setField("isFlexible", e.target.checked)} className="accent-primary" />
              Lots flexibles / semaine
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={form.includeStrength} onChange={(e) => setField("includeStrength", e.target.checked)} className="accent-primary" />
              Renforcement
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={form.includeCrossTraining} onChange={(e) => setField("includeCrossTraining", e.target.checked)} className="accent-primary" />
              Sport croisé
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={form.setAsPrimaryGoal} onChange={(e) => setField("setAsPrimaryGoal", e.target.checked)} className="accent-primary" />
              Objectif principal J-XX
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" disabled={generating}>
              {engine === "local" ? <Cpu className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
              {generating
                ? "Génération..."
                : engine === "local"
                  ? "Générer le plan (Local)"
                  : "Suggérer un plan (IA)"}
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
            onChangeDraft={setDraft}
            onRefuse={() => setDraft(null)}
            onRegenerate={() => void generatePlan()}
            onSaveDraft={() => void onSaveDraft()}
          />
        )}
      </CardContent>
    </Card>
  );
}
