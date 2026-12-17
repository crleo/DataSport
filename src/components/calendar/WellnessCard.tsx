"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, HeartPulse } from "lucide-react";
import { upsertWellnessAction } from "@/actions/wellness";
import type { DailyWellnessRow } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export function WellnessCard({
  date,
  initial,
}: {
  date: string;
  initial: DailyWellnessRow | null;
}) {
  const [open, setOpen] = React.useState(!initial);
  const [sleepHours, setSleepHours] = React.useState(
    initial?.sleepDurationMin ? (initial.sleepDurationMin / 60).toFixed(1) : ""
  );
  const [sleepQuality, setSleepQuality] = React.useState(
    initial?.sleepQuality ? String(initial.sleepQuality) : ""
  );
  const [restingHr, setRestingHr] = React.useState(
    initial?.restingHr ? String(initial.restingHr) : ""
  );
  const [hrvMs, setHrvMs] = React.useState(initial?.hrvMs ? String(initial.hrvMs) : "");
  const [energy, setEnergy] = React.useState(initial?.energy ? String(initial.energy) : "");
  const [soreness, setSoreness] = React.useState(
    initial?.soreness ? String(initial.soreness) : ""
  );
  const [weightKg, setWeightKg] = React.useState(
    initial?.weightKg ? String(initial.weightKg) : ""
  );
  const [rawSteps, setRawSteps] = React.useState(
    initial?.rawSteps != null ? String(initial.rawSteps) : ""
  );
  const [notes, setNotes] = React.useState(initial?.notes ?? "");
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await upsertWellnessAction({
      date,
      sleepDurationMin: sleepHours ? Math.round(Number(sleepHours) * 60) : null,
      sleepQuality: sleepQuality ? Number(sleepQuality) : null,
      restingHr: restingHr ? Number(restingHr) : null,
      hrvMs: hrvMs ? Number(hrvMs) : null,
      energy: energy ? Number(energy) : null,
      soreness: soreness ? Number(soreness) : null,
      weightKg: weightKg ? Number(weightKg) : null,
      rawSteps: rawSteps !== "" ? Number(rawSteps) : null,
      notes: notes || null,
    });
    setMsg(res.message);
    setSaving(false);
    if (res.ok) setOpen(false);
  }

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <HeartPulse className="h-4 w-4 text-primary" />
          <span className="font-semibold">Check-in du jour ({date})</span>
          {initial ? (
            <span className="text-xs text-muted-foreground">
              {initial.sleepDurationMin ? `${(initial.sleepDurationMin / 60).toFixed(1)}h som.` : ""}
              {initial.restingHr ? ` · ${initial.restingHr} bpm` : ""}
              {initial.hrvMs ? ` · HRV ${initial.hrvMs}` : ""}
              {initial.weightKg ? ` · ${initial.weightKg} kg` : ""}
              {initial.rawSteps != null ? ` · ${initial.rawSteps} pas` : ""}
            </span>
          ) : (
            <span className="text-xs text-amber-600 dark:text-amber-400">À renseigner</span>
          )}
        </div>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {open && (
        <CardContent className="pt-0 border-t border-border">
          <form onSubmit={onSubmit} className="grid gap-3 pt-3 grid-cols-2 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>Sommeil (h)</Label>
              <Input type="number" step="0.1" placeholder="7.5" value={sleepHours} onChange={(e) => setSleepHours(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Qualité (1-5)</Label>
              <Input type="number" min="1" max="5" value={sleepQuality} onChange={(e) => setSleepQuality(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>FC repos (bpm)</Label>
              <Input type="number" value={restingHr} onChange={(e) => setRestingHr(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>HRV (ms)</Label>
              <Input type="number" step="0.5" value={hrvMs} onChange={(e) => setHrvMs(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Énergie (1-5)</Label>
              <Input type="number" min="1" max="5" value={energy} onChange={(e) => setEnergy(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Douleurs (1-5)</Label>
              <Input type="number" min="1" max="5" value={soreness} onChange={(e) => setSoreness(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Poids (kg → DEJ)</Label>
              <Input type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Pas bruts montre</Label>
              <Input type="number" value={rawSteps} onChange={(e) => setRawSteps(e.target.value)} />
            </div>
            <div className="col-span-2 sm:col-span-3 space-y-1">
              <Label>Notes</Label>
              <Input placeholder="Ressenti matinal..." value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="col-span-2 sm:col-span-1 flex items-end justify-end">
              <Button type="submit" size="sm" className="w-full" disabled={saving}>
                {saving ? "..." : "Valider"}
              </Button>
            </div>
            {msg && <p className="col-span-full text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}
          </form>
        </CardContent>
      )}
    </Card>
  );
}
