"use client";

import * as React from "react";
import { Calculator, Trash2 } from "lucide-react";
import type { DailyDejResult } from "@/lib/nutrition/dej-engine";
import {
  deleteMetActivityAction,
  updateDailyNutritionOverridesAction,
  updateDailyRawStepsAction,
} from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function DejBreakdownDrawer({
  dej,
  defaultTefMode,
}: {
  dej: DailyDejResult;
  defaultTefMode: "fixed_point" | "real_intake";
}) {
  const [rawSteps, setRawSteps] = React.useState(String(dej.rawSteps));
  const [tefMode, setTefMode] = React.useState<"fixed_point" | "real_intake">(dej.tefMode);
  const [offset, setOffset] = React.useState(String(dej.kcalOffset));
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setRawSteps(String(dej.rawSteps));
    setTefMode(dej.tefMode);
    setOffset(String(dej.kcalOffset));
  }, [dej]);

  async function saveQuickOptions(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await Promise.all([
      updateDailyRawStepsAction(dej.date, Number(rawSteps) || 0),
      updateDailyNutritionOverridesAction({
        date: dej.date,
        tefModeOverride: tefMode === defaultTefMode ? null : tefMode,
        kcalOffsetOverride: Number(offset) || 0,
      }),
    ]);
    setSaving(false);
  }

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <Calculator className="h-3.5 w-3.5" />
          Détail calcul DEJ
        </Button>
      </SheetTrigger>
      <SheetContent className="space-y-4 text-xs">
        <SheetTitle>Audit mathématique DEJ v4.1 ({dej.date})</SheetTitle>

        <form onSubmit={saveQuickOptions} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-lg border border-border p-3 bg-secondary/25 items-end">
          <div className="space-y-1">
            <Label>Pas bruts montre</Label>
            <Input type="number" min="0" value={rawSteps} onChange={(e) => setRawSteps(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Mode TEF</Label>
            <NativeSelect value={tefMode} onChange={(e) => setTefMode(e.target.value as "fixed_point" | "real_intake")}>
              <option value="fixed_point">A — Point fixe</option>
              <option value="real_intake">B — Suivi réel</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label>Offset (kcal)</Label>
            <Input type="number" step="50" value={offset} onChange={(e) => setOffset(e.target.value)} />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "..." : "Recalculer la journée"}
            </Button>
          </div>
        </form>

        <div className="space-y-1.5 rounded-lg border border-border p-3">
          <div className="flex justify-between">
            <span>MB Black (1996) · {dej.ageYears} ans · {dej.weightKg} kg</span>
            <strong>{dej.bmrKcal.toFixed(1)} kcal</strong>
          </div>
          <div className="flex justify-between">
            <span>Posture hors sport (E_posture)</span>
            <strong>{dej.postureKcal.toFixed(1)} kcal</strong>
          </div>
          <div className="flex justify-between">
            <span>
              Pas nets ({dej.rawSteps} bruts − {dej.deductedSportSteps} sport = {dej.netSteps})
            </span>
            <strong>+{dej.stepsNetKcal.toFixed(1)} kcal</strong>
          </div>
          <div className="flex justify-between">
            <span>Séances calendrier NETTES ({dej.workoutsBreakdown.length})</span>
            <strong>+{dej.sportNetKcal.toFixed(1)} kcal</strong>
          </div>
          <div className="flex justify-between">
            <span>Activités MET NETTES ({dej.metBreakdown.length})</span>
            <strong>+{dej.metActivitiesNetKcal.toFixed(1)} kcal</strong>
          </div>
          <div className="flex justify-between border-t border-border pt-1.5">
            <span>Sous-total hors TEF (S)</span>
            <strong>{dej.subtotalBeforeTef.toFixed(1)} kcal</strong>
          </div>
          <div className="flex justify-between">
            <span>TEF ({dej.tefMode === "fixed_point" ? "S/(1−τ) − S" : "Hybride réel"})</span>
            <strong>+{dej.tefKcal.toFixed(1)} kcal</strong>
          </div>
          <div className="flex justify-between border-t border-border pt-1.5 text-sm text-primary">
            <span className="font-semibold">DEJ totale</span>
            <strong>{dej.dejKcal.toFixed(1)} kcal</strong>
          </div>
        </div>

        {dej.workoutsBreakdown.length > 0 && (
          <div className="space-y-1">
            <p className="font-semibold">Séances synchronisées (Brut − MB_h·t)</p>
            {dej.workoutsBreakdown.map((w) => (
              <div key={w.workoutId} className="rounded-md bg-secondary/40 p-2 flex justify-between gap-2">
                <div>
                  <p className="font-medium">{w.title} ({w.status === "completed" ? "réalisée" : "prévue"})</p>
                  <p className="text-[11px] text-muted-foreground">
                    {w.method} · Brut {w.grossKcal.toFixed(0)} − MB {w.bmrDeductedKcal.toFixed(0)}
                  </p>
                  {w.estimatedSteps > 0 && (
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      −{w.estimatedSteps.toLocaleString("fr-FR")} pas
                      {w.estimatedStepsDetail ? ` (${w.estimatedStepsDetail})` : ""}
                    </p>
                  )}
                </div>
                <strong className="shrink-0">+{w.netKcal.toFixed(0)} kcal</strong>
              </div>
            ))}
          </div>
        )}

        {dej.metBreakdown.length > 0 && (
          <div className="space-y-1">
            <p className="font-semibold">Activités MET hors-calendrier</p>
            {dej.metBreakdown.map((m) => (
              <div key={m.id} className="rounded-md bg-secondary/40 p-2 flex items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{m.label}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {m.durationMin} min · {m.met} MET · Brut {m.grossKcal.toFixed(0)} kcal
                    {m.estimatedSteps > 0 ? ` · −${m.estimatedSteps.toLocaleString("fr-FR")} pas` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <strong>+{m.netKcal.toFixed(0)}</strong>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => void deleteMetActivityAction(m.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
