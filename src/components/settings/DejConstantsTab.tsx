"use client";

import * as React from "react";
import { saveDejSettingsAction } from "@/actions/settings";
import type { AthleteProfileRow } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function DejConstantsTab({ profile }: { profile: AthleteProfileRow }) {
  const [postureFactor, setPostureFactor] = React.useState(String(profile.postureFactor));
  const [cyclingEfficiency, setCyclingEfficiency] = React.useState(String(profile.cyclingEfficiency));
  const [tefMode, setTefMode] = React.useState<"fixed_point" | "real_intake">(profile.tefMode);
  const [targetProtGKg, setTargetProtGKg] = React.useState(String(profile.targetProtGKg));
  const [minFatGKg, setMinFatGKg] = React.useState(String(profile.minFatGKg));
  const [minFatDejPct, setMinFatDejPct] = React.useState(String(profile.minFatDejPct));
  const [kcalOffset, setKcalOffset] = React.useState(String(profile.kcalOffset));
  const [autoDeductSportSteps, setAutoDeductSportSteps] = React.useState(profile.autoDeductSportSteps);
  const [dejConstantsJson, setDejConstantsJson] = React.useState(profile.dejConstantsJson ?? "");
  const [status, setStatus] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    const res = await saveDejSettingsAction({
      postureFactor,
      cyclingEfficiency,
      tefMode,
      targetProtGKg,
      minFatGKg,
      minFatDejPct,
      kcalOffset,
      autoDeductSportSteps,
      dejConstantsJson: dejConstantsJson.trim() || null,
    });
    setStatus(res);
    setSaving(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Moteur métabolique DEJ v4.1 (« Zéro double-comptage »)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Facteur posture hors sport (défaut 1.10 sédentaire)</Label>
            <Input type="number" step="0.01" value={postureFactor} onChange={(e) => setPostureFactor(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Rendement cyclisme η (défaut 0.23)</Label>
            <Input type="number" step="0.005" value={cyclingEfficiency} onChange={(e) => setCyclingEfficiency(e.target.value)} />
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
            <Label>Plancher lipides (g/kg)</Label>
            <Input type="number" step="0.05" value={minFatGKg} onChange={(e) => setMinFatGKg(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Plancher lipides (% DEJ, ex. 0.20 = 20 %)</Label>
            <Input type="number" step="0.01" value={minFatDejPct} onChange={(e) => setMinFatDejPct(e.target.value)} />
          </div>
          <div className="flex items-center gap-2 pt-5">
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
        <CardHeader>
          <CardTitle>Overrides avancés DEJ (JSON optionnel)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <Textarea
            placeholder='{"tefFixedTau": 0.0848, "margariaNetKcalPerKgKm": 0.90}'
            value={dejConstantsJson}
            onChange={(e) => setDejConstantsJson(e.target.value)}
            className="font-mono text-xs"
          />
          <p className="text-[11px] text-muted-foreground">
            Laissez vide pour utiliser les constantes officielles DEJ v4.1 validées par tests unitaires.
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
