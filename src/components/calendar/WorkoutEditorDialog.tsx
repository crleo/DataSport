"use client";

import * as React from "react";
import { BookmarkPlus } from "lucide-react";
import type { WorkoutRow, WorkoutTemplateRow } from "@/db/schema";
import { SPORT_LABELS, SPORT_VALUES, type SportType } from "@/lib/schemas/settings";
import type { StrengthSet, WorkoutStep } from "@/lib/schemas/workout";
import { saveTemplateAction, upsertWorkoutAction } from "@/actions/workouts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { StepBuilder } from "./StepBuilder";
import { StrengthSetsEditor } from "./StrengthSetsEditor";

function safeParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function buildInitialState(workout: WorkoutRow | null, defaultDate: string) {
  const dur = workout?.durationSec ?? workout?.plannedDurationSec;
  const dist = workout?.distanceM ?? workout?.plannedDistanceM;
  return {
    date: workout?.date ?? defaultDate,
    sport: (workout?.sport ?? "run") as SportType,
    status: (workout?.status ?? "planned") as "planned" | "completed" | "skipped",
    title: workout?.title ?? "",
    notes: workout?.notes ?? "",
    durationMin: dur ? String(Math.round(dur / 60)) : "",
    distanceKm: dist ? String((dist / 1000).toFixed(1)) : "",
    avgHr: workout?.avgHr ? String(workout.avgHr) : "",
    avgPowerW: workout?.avgPowerW ? String(workout.avgPowerW) : "",
    rpe: workout?.rpe ? String(workout.rpe) : "",
    steps: safeParse<WorkoutStep[]>(workout?.structureJson, []),
    strengthSets: safeParse<StrengthSet[]>(workout?.strengthSetsJson, []),
  };
}

export function WorkoutEditorDialog({
  open,
  onOpenChange,
  defaultDate,
  workout,
  templates,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaultDate: string;
  workout: WorkoutRow | null;
  templates: WorkoutTemplateRow[];
}) {
  const [form, setForm] = React.useState(() => buildInitialState(workout, defaultDate));
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);

  React.useEffect(() => {
    setForm(buildInitialState(workout, defaultDate));
    setMsg(null);
  }, [workout, defaultDate, open]);

  const patch = <K extends keyof typeof form>(key: K, val: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  function applyTemplate(templateId: string) {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setForm((prev) => ({
      ...prev,
      sport: tpl.sport,
      title: tpl.name,
      notes: tpl.description ?? "",
      steps: safeParse(tpl.structureJson, []),
      strengthSets: safeParse(tpl.strengthSetsJson, []),
      durationMin: tpl.estimatedDurationSec
        ? String(Math.round(tpl.estimatedDurationSec / 60))
        : prev.durationMin,
    }));
  }

  async function onSaveAsTemplate() {
    if (!form.title.trim()) return;
    const res = await saveTemplateAction({
      name: form.title,
      sport: form.sport,
      description: form.notes || null,
      structure: form.steps.length > 0 ? form.steps : null,
      strengthSets: form.strengthSets.length > 0 ? form.strengthSets : null,
    });
    setMsg(res.message);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const durSec = form.durationMin ? Math.round(Number(form.durationMin) * 60) : null;
    const distM = form.distanceKm ? Math.round(Number(form.distanceKm) * 1000) : null;
    const validSets = form.strengthSets.filter((s) => s.exercise.trim());

    const res = await upsertWorkoutAction({
      id: workout?.id,
      date: form.date,
      sport: form.sport,
      status: form.status,
      title: form.title,
      notes: form.notes || null,
      plannedDurationSec: form.status === "planned" ? durSec : workout?.plannedDurationSec ?? durSec,
      plannedDistanceM: form.status === "planned" ? distM : workout?.plannedDistanceM ?? distM,
      durationSec: form.status === "completed" ? durSec : null,
      distanceM: form.status === "completed" ? distM : null,
      avgHr: form.avgHr ? Number(form.avgHr) : null,
      avgPowerW: form.avgPowerW ? Number(form.avgPowerW) : null,
      rpe: form.rpe ? Number(form.rpe) : null,
      structure: form.steps.length > 0 ? form.steps : null,
      strengthSets: validSets.length > 0 ? validSets : null,
    });
    setSaving(false);
    if (res.ok) onOpenChange(false);
    else setMsg(res.message);
  }

  const isStrength = form.sport === "strength" || form.sport === "mobility";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{workout ? "Modifier la séance" : "Nouvelle séance"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-3">
          {!workout && templates.length > 0 && (
            <div className="space-y-1">
              <Label>Charger un modèle</Label>
              <NativeSelect defaultValue="" onChange={(e) => applyTemplate(e.target.value)}>
                <option value="">— Choisir un modèle —</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{SPORT_LABELS[t.sport]}] {t.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Date</Label>
              <Input type="date" value={form.date} onChange={(e) => patch("date", e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Sport</Label>
              <NativeSelect value={form.sport} onChange={(e) => patch("sport", e.target.value as SportType)}>
                {SPORT_VALUES.map((s) => (
                  <option key={s} value={s}>{SPORT_LABELS[s]}</option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Statut</Label>
              <NativeSelect
                value={form.status}
                onChange={(e) => patch("status", e.target.value as "planned" | "completed" | "skipped")}
              >
                <option value="planned">Planifiée</option>
                <option value="completed">Réalisée</option>
                <option value="skipped">Annulée</option>
              </NativeSelect>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Titre</Label>
            <Input
              placeholder="ex. EF 50 min Z1 ou 4×4 min Z3"
              value={form.title}
              onChange={(e) => patch("title", e.target.value)}
              required
            />
          </div>

          <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
            <div className="space-y-1">
              <Label>Durée (min)</Label>
              <Input type="number" value={form.durationMin} onChange={(e) => patch("durationMin", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Distance (km)</Label>
              <Input type="number" step="0.1" value={form.distanceKm} onChange={(e) => patch("distanceKm", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>FC moy (bpm)</Label>
              <Input type="number" value={form.avgHr} onChange={(e) => patch("avgHr", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Puiss. (W)</Label>
              <Input type="number" value={form.avgPowerW} onChange={(e) => patch("avgPowerW", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>RPE (1-10)</Label>
              <Input type="number" min="1" max="10" value={form.rpe} onChange={(e) => patch("rpe", e.target.value)} />
            </div>
          </div>

          {isStrength ? (
            <StrengthSetsEditor sets={form.strengthSets} onChange={(s) => patch("strengthSets", s)} />
          ) : (
            <StepBuilder steps={form.steps} onChange={(s) => patch("steps", s)} />
          )}

          <div className="space-y-1">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => patch("notes", e.target.value)} />
          </div>

          {msg && <p className="text-xs text-primary font-medium">{msg}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={onSaveAsTemplate}>
              <BookmarkPlus className="h-3.5 w-3.5" />
              Sauver en modèle
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Enregistrement..." : "Enregistrer"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
