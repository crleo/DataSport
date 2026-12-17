"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { createRacePlanAction } from "@/actions/race";
import { addDays, todayIso } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function RaceGpxCreator() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [sport, setSport] = React.useState<"run" | "bike">("run");
  const [raceDate, setRaceDate] = React.useState(addDays(todayIso(), 30));
  const [targetTier, setTargetTier] = React.useState<"comfort" | "realistic" | "ambitious">("realistic");
  const [pacingStrategy, setPacingStrategy] = React.useState<
    "even_effort" | "negative_split" | "conservative_finish"
  >("even_effort");
  const [carbsGPerHour, setCarbsGPerHour] = React.useState("60");
  const [hydrationMlPerHour, setHydrationMlPerHour] = React.useState("600");
  const [gpxXml, setGpxXml] = React.useState("");
  const [fileName, setFileName] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  async function onPickFile(file: File | null) {
    if (!file) return;
    const text = await file.text();
    setGpxXml(text);
    setFileName(file.name);
    if (!name.trim()) setName(file.name.replace(/\.gpx$/i, ""));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!gpxXml) {
      setErr("Sélectionnez un fichier .gpx.");
      return;
    }
    setBusy(true);
    setErr(null);
    const res = await createRacePlanAction({
      name,
      sport,
      raceDate,
      targetTier,
      pacingStrategy,
      carbsGPerHour: Number(carbsGPerHour) || 60,
      hydrationMlPerHour: Number(hydrationMlPerHour) || 600,
      gpxXml,
    });
    setBusy(false);
    if (res.ok && res.id) {
      setName("");
      setGpxXml("");
      setFileName("");
      router.push(`/race?id=${res.id}`);
      router.refresh();
    } else {
      setErr(res.message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Importer un tracé GPX &amp; générer la stratégie</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3 text-xs">
          <div className="grid gap-2.5 sm:grid-cols-4">
            <div className="sm:col-span-2 space-y-1">
              <Label>Nom de la course</Label>
              <Input
                placeholder="ex. Marathon de Lyon"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Sport</Label>
              <NativeSelect value={sport} onChange={(e) => setSport(e.target.value as "run" | "bike")}>
                <option value="run">Course / Trail</option>
                <option value="bike">Vélo (Puissance)</option>
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Date de course</Label>
              <Input type="date" value={raceDate} onChange={(e) => setRaceDate(e.target.value)} required />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>Objectif chrono</Label>
              <NativeSelect value={targetTier} onChange={(e) => setTargetTier(e.target.value as "comfort" | "realistic" | "ambitious")}>
                <option value="comfort">Confort</option>
                <option value="realistic">Réaliste</option>
                <option value="ambitious">Ambitieux</option>
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Stratégie d&apos;allure</Label>
              <NativeSelect value={pacingStrategy} onChange={(e) => setPacingStrategy(e.target.value as "even_effort" | "negative_split" | "conservative_finish")}>
                <option value="even_effort">Effort constant (iso-effort)</option>
                <option value="negative_split">Negative split</option>
                <option value="conservative_finish">Fin prudente</option>
              </NativeSelect>
            </div>
            <div className="space-y-1">
              <Label>Glucides (g/h)</Label>
              <Input type="number" min="20" max="120" value={carbsGPerHour} onChange={(e) => setCarbsGPerHour(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Hydratation (ml/h)</Label>
              <Input type="number" min="250" max="1200" step="50" value={hydrationMlPerHour} onChange={(e) => setHydrationMlPerHour(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 cursor-pointer hover:bg-secondary/50">
              <Upload className="h-4 w-4" />
              <span>{fileName || "Choisir un fichier .gpx"}</span>
              <input
                type="file"
                accept=".gpx"
                className="hidden"
                onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <Button type="submit" size="sm" disabled={busy || !gpxXml}>
              {busy ? "Calcul GPX..." : "Calculer le plan de course"}
            </Button>
          </div>
          {err && <p className="text-destructive">{err}</p>}
        </form>
      </CardContent>
    </Card>
  );
}
