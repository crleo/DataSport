"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronUp, HeartPulse, Minus, Plus } from "lucide-react";
import { upsertWellnessAction } from "@/actions/wellness";
import type { DailyWellnessRow } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";

function ScalePills({
  label,
  value,
  onChange,
  invertColor = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  invertColor?: boolean;
}) {
  const activeTone = (n: number) => {
    const good = invertColor ? n <= 2 : n >= 4;
    const bad = invertColor ? n >= 4 : n <= 2;
    if (good) return "bg-[#6fb89c] text-[#14121b] border-[#6fb89c]";
    if (bad) return "bg-[#df7a88] text-white border-[#df7a88]";
    return "bg-[#e3ca83] text-[#14121b] border-[#e3ca83]";
  };

  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <div className="grid grid-cols-5 gap-1">
        {[1, 2, 3, 4, 5].map((n) => {
          const active = value === String(n);
          return (
            <motion.button
              key={n}
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={{ type: "spring", stiffness: 500, damping: 25 }}
              onClick={() => onChange(active ? "" : String(n))}
              className={`h-9 rounded-xl border text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                active
                  ? activeTone(n)
                  : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"
              }`}
            >
              {n}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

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

  function bumpSleep(delta: number) {
    const cur = Number(sleepHours) || 7.5;
    const next = Math.min(14, Math.max(2, Math.round((cur + delta) * 10) / 10));
    setSleepHours(next.toFixed(1));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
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
    setSaving(false);
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) setOpen(false);
  }

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-2 text-sm min-w-0 pr-2">
          <HeartPulse className="h-4 w-4 text-[#c4b5fd] shrink-0" />
          <span className="font-semibold">Check-in ({date})</span>
          {initial ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {initial.sleepDurationMin ? `${(initial.sleepDurationMin / 60).toFixed(1)}h` : ""}
              {initial.restingHr ? ` · ${initial.restingHr} bpm` : ""}
              {initial.hrvMs ? ` · HRV ${initial.hrvMs}` : ""}
              {initial.weightKg ? ` · ${initial.weightKg} kg` : ""}
              {initial.rawSteps != null ? ` · ${initial.rawSteps} pas` : ""}
            </span>
          ) : (
            <span className="text-xs font-medium text-amber-500">À renseigner</span>
          )}
        </div>
        {open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <CardContent className="pt-0 border-t border-border">
          <form onSubmit={onSubmit} className="space-y-3 pt-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <ScalePills label="Qualité sommeil" value={sleepQuality} onChange={setSleepQuality} />
              <ScalePills label="Énergie / Forme" value={energy} onChange={setEnergy} />
              <ScalePills label="Courbatures" value={soreness} onChange={setSoreness} invertColor />
            </div>

            <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-5">
              <div className="space-y-1 col-span-2 sm:col-span-1">
                <Label>Sommeil (h)</Label>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={() => bumpSleep(-0.5)}>
                    <Minus className="h-3.5 w-3.5" />
                  </Button>
                  <Input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    placeholder="7.5"
                    value={sleepHours}
                    onChange={(e) => setSleepHours(e.target.value)}
                  />
                  <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={() => bumpSleep(0.5)}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <div className="space-y-1">
                <Label>FC repos (bpm)</Label>
                <Input type="number" inputMode="numeric" value={restingHr} onChange={(e) => setRestingHr(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>HRV (ms)</Label>
                <Input type="number" step="0.5" inputMode="decimal" value={hrvMs} onChange={(e) => setHrvMs(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Poids (kg)</Label>
                <Input type="number" step="0.1" inputMode="decimal" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Pas montre</Label>
                <Input type="number" inputMode="numeric" value={rawSteps} onChange={(e) => setRawSteps(e.target.value)} />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
              <div className="flex-1 space-y-1">
                <Label>Notes</Label>
                <Input placeholder="Ressenti matinal..." value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
              <Button type="submit" size="sm" className="sm:w-32" disabled={saving}>
                {saving ? "..." : "Valider"}
              </Button>
            </div>
          </form>
            </CardContent>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
