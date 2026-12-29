"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { saveDejSettingsAction } from "@/actions/settings";
import { recomputeHistoricalAnalyticsAction } from "@/actions/workouts";
import type { AthleteProfileRow } from "@/db/schema";
import { resolveDejConstants } from "@/lib/nutrition/dej-engine";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function DejConstantsTab({ profile }: { profile: AthleteProfileRow }) {
  const initialConst = React.useMemo(
    () => resolveDejConstants(profile.dejConstantsJson),
    [profile.dejConstantsJson]
  );

  const [postureFactor, setPostureFactor] = React.useState(String(profile.postureFactor));
  const [cyclingEfficiency, setCyclingEfficiency] = React.useState(String(profile.cyclingEfficiency));
  const [margariaCost, setMargariaCost] = React.useState(String(initialConst.margariaNetKcalPerKgKm));
  const [bikeMassKg, setBikeMassKg] = React.useState(String(initialConst.bikeMassKg));
  const [tefMode, setTefMode] = React.useState<"fixed_point" | "real_intake">(profile.tefMode);
  const [targetProtGKg, setTargetProtGKg] = React.useState(String(profile.targetProtGKg));
  const [minFatGKg, setMinFatGKg] = React.useState(String(profile.minFatGKg));
  const [minFatDejPct, setMinFatDejPct] = React.useState(String(profile.minFatDejPct));
  const [kcalOffset, setKcalOffset] = React.useState(String(profile.kcalOffset));
  const [autoDeductSportSteps, setAutoDeductSportSteps] = React.useState(profile.autoDeductSportSteps);
  const [dejConstantsJson, setDejConstantsJson] = React.useState(profile.dejConstantsJson ?? "");
  const [status, setStatus] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [recomputing, setRecomputing] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    let mergedObj: Record<string, unknown> = {};
    if (dejConstantsJson.trim()) {
      try {
        mergedObj = JSON.parse(dejConstantsJson) as Record<string, unknown>;
      } catch {
        setStatus({ ok: false, message: "JSON des overrides invalide." });
        setSaving(false);
        return;
      }
    }
    const mNum = Number(margariaCost);
    const bNum = Number(bikeMassKg);
    if (Number.isFinite(mNum) && mNum >= 0.5 && mNum <= 1.5) {
      mergedObj.margariaNetKcalPerKgKm = mNum;
    }
    if (Number.isFinite(bNum) && bNum >= 4 && bNum <= 25) {
      mergedObj.bikeMassKg = bNum;
    }
    const nextJson = Object.keys(mergedObj).length > 0 ? JSON.stringify(mergedObj) : null;
    setDejConstantsJson(nextJson ?? "");

    const res = await saveDejSettingsAction({
      postureFactor,
      cyclingEfficiency,
      tefMode,
      targetProtGKg,
      minFatGKg,
      minFatDejPct,
      kcalOffset,
      autoDeductSportSteps,
      dejConstantsJson: nextJson,
    });
    setStatus(res);
    setSaving(false);
  }

  async function onRecomputeHistory() {
    setRecomputing(true);
    setStatus(null);
    const res = await recomputeHistoricalAnalyticsAction();
    setStatus(res);
    setRecomputing(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Paramètres DEJ &amp; Modèles caloriques internes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Facteur posture hors sport (défaut 1.10 sédentaire)</Label>
            <Input type="number" step="0.01" value={postureFactor} onChange={(e) => setPostureFactor(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Coût net course Margaria (kcal/kg/km, défaut 0.90)</Label>
            <Input type="number" step="0.01" min="0.5" max="1.5" value={margariaCost} onChange={(e) => setMargariaCost(e.target.value)} />
            <p className="text-[11px] text-muted-foreground">Intégré avec Minetti (2002) sur le profil d&apos;altitude D+/D-</p>
          </div>
          <div className="space-y-1">
            <Label>Rendement cyclisme η (défaut 0.23)</Label>
            <Input type="number" step="0.005" value={cyclingEfficiency} onChange={(e) => setCyclingEfficiency(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Masse vélo + équipement (kg, défaut 9.0)</Label>
            <Input type="number" step="0.5" min="4" max="25" value={bikeMassKg} onChange={(e) => setBikeMassKg(e.target.value)} />
            <p className="text-[11px] text-muted-foreground">Modèle physique Martin (D+ + roulement + aéro) sans capteur de puissance</p>
          </div>
          <div className="space-y-1">
            <Label>Mode TEF par défaut</Label>
            <NativeSelect value={tefMode} onChange={(e) => setTefMode(e.target.value as "fixed_point" | "real_intake")}>
              <option value="fixed_point">Mode A — Maintien / Point fixe (S / (1 − τ))</option>
              <option value="real_intake">Mode B — Suivi réel hybride (macros + directKcal)</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label>Offset calorique quotidien (kcal)</Label>
            <Input type="number" step="50" value={kcalOffset} onChange={(e) => setKcalOffset(e.target.value)} />
            <p className="text-[11px] text-muted-foreground">0 = maintien, -300 = déficit léger, +400 = carb-loading</p>
          </div>
          <div className="space-y-1">
            <Label>Protéines cibles (g/kg)</Label>
            <Input type="number" step="0.1" value={targetProtGKg} onChange={(e) => setTargetProtGKg(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Plancher lipides (g/kg) &amp; % DEJ</Label>
            <div className="grid grid-cols-2 gap-2">
              <Input type="number" step="0.05" value={minFatGKg} onChange={(e) => setMinFatGKg(e.target.value)} aria-label="Lipides g/kg" />
              <Input type="number" step="0.01" value={minFatDejPct} onChange={(e) => setMinFatDejPct(e.target.value)} aria-label="Lipides % DEJ" />
            </div>
          </div>
          <div className="sm:col-span-2 flex items-center gap-2 pt-1">
            <input
              id="autoDeductSportSteps"
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={autoDeductSportSteps}
              onChange={(e) => setAutoDeductSportSteps(e.target.checked)}
            />
            <Label htmlFor="autoDeductSportSteps" className="text-foreground cursor-pointer">
              Déduire automatiquement les pas des séances course &amp; marche MET
            </Label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle>Overrides avancés DEJ &amp; Historique</CardTitle>
          <Button type="button" variant="outline" size="sm" disabled={recomputing} onClick={() => void onRecomputeHistory()}>
            <RefreshCw className={`h-3.5 w-3.5 ${recomputing ? "animate-spin" : ""}`} />
            {recomputing ? "Recalcul en cours..." : "Recalculer toutes mes séances"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <Textarea
            placeholder='{"bikeCrr": 0.0045, "bikeCdA": 0.34, "margariaNetKcalPerKgKm": 0.90}'
            value={dejConstantsJson}
            onChange={(e) => setDejConstantsJson(e.target.value)}
            className="font-mono text-base md:text-xs"
          />
          <p className="text-[11px] text-muted-foreground">
            Le recalcul rétroactif met à jour les calories internes (Margaria-Minetti course, Capteur puissance / Physique Martin vélo) sur toutes les activités déjà importées.
          </p>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3">
        {status ? (
          <p className={`text-xs font-medium ${status.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>
            {status.message}
          </p>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={saving}>
          {saving ? "Enregistrement..." : "Enregistrer paramètres DEJ"}
        </Button>
      </div>
    </form>
  );
}
