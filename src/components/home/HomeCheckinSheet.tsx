"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, HeartPulse, Minus, Plus } from "lucide-react";
import { upsertWellnessAction } from "@/actions/wellness";
import type { DailyWellnessRow, InjuryLogRow } from "@/db/schema";
import { addDays, formatFrDateLabel } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { showToast } from "@/components/ui/toast";
import { CheckinInjurySection } from "./CheckinInjurySection";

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
    if (good) return "bg-[#80c4a8] text-[#14121d] border-[#80c4a8]";
    if (bad) return "bg-[#df8492] text-white border-[#df8492]";
    return "bg-[#ebe0a8] text-[#14121d] border-[#ebe0a8]";
  };

  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => {
          const active = value === String(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(active ? "" : String(n))}
              className={`tactile h-9 rounded-xl border text-xs font-bold tabular-nums cursor-pointer ${
                active
                  ? activeTone(n)
                  : "border-border bg-secondary/45 text-muted-foreground hover:text-foreground"
              }`}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 1-tap matte Check-in launcher with multi-day backfill & injury quick-tags. */
export function HomeCheckinSheet({
  date,
  initial,
  initialInjuries = [],
}: {
  date: string;
  initial: DailyWellnessRow | null;
  initialInjuries?: InjuryLogRow[];
}) {
  const [open, setOpen] = React.useState(false);
  const [activeDate, setActiveDate] = React.useState(date);
  const [loadingDate, setLoadingDate] = React.useState(false);
  const [activeInjuries, setActiveInjuries] = React.useState<InjuryLogRow[]>(initialInjuries);
  const [sleepHours, setSleepHours] = React.useState("");
  const [sleepQuality, setSleepQuality] = React.useState("");
  const [restingHr, setRestingHr] = React.useState("");
  const [hrvMs, setHrvMs] = React.useState("");
  const [energy, setEnergy] = React.useState("");
  const [soreness, setSoreness] = React.useState("");
  const [weightKg, setWeightKg] = React.useState("");
  const [rawSteps, setRawSteps] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const hydrate = React.useCallback((row: DailyWellnessRow | null) => {
    setSleepHours(row?.sleepDurationMin ? (row.sleepDurationMin / 60).toFixed(1) : "");
    setSleepQuality(row?.sleepQuality ? String(row.sleepQuality) : "");
    setRestingHr(row?.restingHr ? String(row.restingHr) : "");
    setHrvMs(row?.hrvMs ? String(row.hrvMs) : "");
    setEnergy(row?.energy ? String(row.energy) : "");
    setSoreness(row?.soreness ? String(row.soreness) : "");
    setWeightKg(row?.weightKg ? String(row.weightKg) : "");
    setRawSteps(row?.rawSteps != null ? String(row.rawSteps) : "");
    setNotes(row?.notes ?? "");
  }, []);

  React.useEffect(() => {
    setActiveDate(date);
    hydrate(initial);
    setActiveInjuries(initialInjuries);
  }, [date, initial, initialInjuries, hydrate]);

  async function loadDate(targetDate: string) {
    setActiveDate(targetDate);
    setLoadingDate(true);
    try {
      const res = await fetch(`/api/wellness?date=${encodeURIComponent(targetDate)}`);
      const data = await res.json();
      if (data.ok) {
        hydrate(data.wellness ?? null);
        if (Array.isArray(data.activeInjuries)) setActiveInjuries(data.activeInjuries);
      }
    } finally {
      setLoadingDate(false);
    }
  }

  function bumpSleep(delta: number) {
    const cur = Number(sleepHours) || 7.5;
    const next = Math.min(14, Math.max(2, Math.round((cur + delta) * 10) / 10));
    setSleepHours(next.toFixed(1));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await upsertWellnessAction({
      date: activeDate,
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
    if (res.ok && activeDate === date) setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          className="tactile w-full matte-card rounded-2xl border border-border/90 px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:border-[#c4b5fd]/40"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#c4b5fd]/16 text-[#6d5ca6] dark:text-[#c4b5fd]">
              <HeartPulse className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold leading-tight">
                Check-in matinal
                {activeInjuries.length > 0 && (
                  <span className="ml-1.5 rounded-full bg-[#df8492]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#df8492]">
                    {activeInjuries.length} gêne{activeInjuries.length > 1 ? "s" : ""}
                  </span>
                )}
              </p>
              {initial ? (
                <p className="text-[11px] text-muted-foreground tabular-nums truncate mt-0.5">
                  {[
                    initial.sleepDurationMin ? `${(initial.sleepDurationMin / 60).toFixed(1)}h sommeil` : null,
                    initial.restingHr ? `${initial.restingHr} bpm` : null,
                    initial.hrvMs ? `HRV ${initial.hrvMs}` : null,
                    initial.weightKg ? `${initial.weightKg} kg` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Complété"}
                </p>
              ) : (
                <p className="text-[11px] text-[#8a6d1f] dark:text-[#ebe0a8] font-medium mt-0.5">
                  Renseigner sommeil, forme &amp; poids en 15s
                </p>
              )}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        </button>
      </SheetTrigger>

      <SheetContent className="space-y-4">
        <div className="space-y-2">
          <SheetTitle>Check-in matinal</SheetTitle>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/35 px-2 py-1.5">
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => void loadDate(addDays(activeDate, -1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-xs font-semibold capitalize">
              {activeDate === date ? "Aujourd'hui" : formatFrDateLabel(activeDate)} ({activeDate})
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              disabled={activeDate >= date}
              onClick={() => void loadDate(addDays(activeDate, 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <form onSubmit={onSubmit} className={`space-y-4 ${loadingDate ? "opacity-60 pointer-events-none" : ""}`}>
          <div className="grid gap-3">
            <ScalePills label="Qualité sommeil" value={sleepQuality} onChange={setSleepQuality} />
            <ScalePills label="Énergie / Forme" value={energy} onChange={setEnergy} />
            <ScalePills label="Courbatures" value={soreness} onChange={setSoreness} invertColor />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1 col-span-2">
              <Label>Sommeil (heures)</Label>
              <div className="flex items-center gap-1.5">
                <Button type="button" variant="outline" size="icon" onClick={() => bumpSleep(-0.5)}>
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <Input type="number" step="0.1" inputMode="decimal" placeholder="7.5" value={sleepHours} onChange={(e) => setSleepHours(e.target.value)} />
                <Button type="button" variant="outline" size="icon" onClick={() => bumpSleep(0.5)}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            <div className="space-y-1"><Label>FC repos (bpm)</Label><Input type="number" inputMode="numeric" value={restingHr} onChange={(e) => setRestingHr(e.target.value)} /></div>
            <div className="space-y-1"><Label>HRV (ms)</Label><Input type="number" step="0.5" inputMode="decimal" value={hrvMs} onChange={(e) => setHrvMs(e.target.value)} /></div>
            <div className="space-y-1"><Label>Poids (kg)</Label><Input type="number" step="0.1" inputMode="decimal" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} /></div>
            <div className="space-y-1"><Label>Pas montre</Label><Input type="number" inputMode="numeric" value={rawSteps} onChange={(e) => setRawSteps(e.target.value)} /></div>
          </div>

          <div className="space-y-1">
            <Label>Notes</Label>
            <Input placeholder="Ressenti matinal..." value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <CheckinInjurySection date={activeDate} activeInjuries={activeInjuries} onChanged={() => void loadDate(activeDate)} />

          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? "Enregistrement..." : "Valider le check-in"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
