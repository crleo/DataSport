"use client";

import * as React from "react";
import { Flame } from "lucide-react";
import { setWorkoutTssSourceAction } from "@/actions/workouts";
import type { TssSource, WorkoutTssCandidates } from "@/lib/schemas/workout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";

const SOURCE_LABELS: Record<TssSource, string> = {
  power: "Puissance (pTSS)",
  pace: "Allure / GAP 30s (rTSS)",
  swim: "Natation CSS (sTSS)",
  hr: "Fréquence cardiaque (hrTSS)",
  manual: "Manuel",
};

export function SessionTssSelector({
  workoutId,
  currentTss,
  currentIf,
  activeSource,
  candidates,
}: {
  workoutId: string;
  currentTss: number | null;
  currentIf: number | null;
  activeSource?: TssSource;
  candidates?: WorkoutTssCandidates;
}) {
  const [source, setSource] = React.useState<TssSource | undefined>(activeSource);
  const [manualOpen, setManualOpen] = React.useState(false);
  const [manualVal, setManualVal] = React.useState(currentTss ? String(Math.round(currentTss)) : "");
  const [busy, setBusy] = React.useState(false);

  const available = (["power", "pace", "swim", "hr"] as const).filter(
    (k) => candidates?.[k] != null
  );

  if (available.length === 0 && currentTss == null) return null;

  async function pick(next: TssSource, manualNum?: number) {
    setBusy(true);
    const res = await setWorkoutTssSourceAction(workoutId, next, manualNum);
    setBusy(false);
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) {
      setSource(next);
      setManualOpen(false);
    }
  }

  return (
    <div className="matte-card rounded-2xl border border-border/90 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 font-bold text-[#6d5ca6] dark:text-[#c4b5fd]">
          <Flame className="h-3.5 w-3.5" />
          Méthode TSS
        </span>
        <span className="text-muted-foreground tabular-nums">
          Actif : <strong className="text-foreground">{currentTss != null ? Math.round(currentTss) : "—"} TSS</strong>
          {currentIf != null ? ` (IF ${currentIf.toFixed(2)})` : ""}
          {source ? ` · ${SOURCE_LABELS[source]}` : ""}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {available.map((key) => {
          const c = candidates![key]!;
          const active = source === key;
          return (
            <button
              key={key}
              type="button"
              disabled={busy}
              onClick={() => void pick(key)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums cursor-pointer transition-colors ${
                active
                  ? "border-[#c4b5fd] bg-[#c4b5fd]/20 text-foreground font-semibold"
                  : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
              }`}
            >
              {key === "power" ? "pTSS" : key === "pace" ? "rTSS" : key === "swim" ? "sTSS" : "hrTSS"}{" "}
              {Math.round(c.tss)}
            </button>
          );
        })}
        <button
          type="button"
          disabled={busy}
          onClick={() => setManualOpen((v) => !v)}
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium cursor-pointer ${
            source === "manual" || manualOpen
              ? "border-[#ebe0a8] bg-[#ebe0a8]/20 text-foreground font-semibold"
              : "border-border bg-secondary/40 text-muted-foreground hover:text-foreground"
          }`}
        >
          Manuel
        </button>
        {manualOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const num = Number(manualVal);
              if (Number.isFinite(num) && num >= 0 && num <= 1200) void pick("manual", num);
            }}
            className="inline-flex items-center gap-1 ml-1"
          >
            <Input
              type="number"
              min={0}
              max={1200}
              value={manualVal}
              onChange={(e) => setManualVal(e.target.value)}
              className="h-7 w-16 text-xs px-2"
            />
            <Button type="submit" size="sm" className="h-7 px-2 text-[11px]" disabled={busy}>
              OK
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
