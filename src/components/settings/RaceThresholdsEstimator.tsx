"use client";

import * as React from "react";
import { Calculator, HeartPulse } from "lucide-react";
import {
  estimateHrThresholds,
  estimateRunThresholdsFromRace,
  predictRaceTimeSec,
} from "@/lib/physiology/zones";
import { formatPace } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const DISTANCE_PRESETS = [
  { label: "5 km", meters: 5000 },
  { label: "10 km", meters: 10000 },
  { label: "15 km", meters: 15000 },
  { label: "Semi", meters: 21098 },
  { label: "Marathon", meters: 42195 },
] as const;

function formatClock(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return "—";
  const s = Math.round(totalSec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}h${String(m).padStart(2, "0")}'${String(sec).padStart(2, "0")}`
    : `${m}'${String(sec).padStart(2, "0")}`;
}

export function RaceThresholdsEstimator({
  restingHr,
  maxHr,
  onApplyRun,
  onApplyHr,
}: {
  restingHr: number;
  maxHr: number;
  onApplyRun: (est: {
    vdot: number;
    runLt1PaceSec: number;
    runLt2PaceSec: number;
    noteHint: string;
  }) => void;
  onApplyHr: (hr: {
    runLt1Hr: number;
    runLt2Hr: number;
    bikeLt1Hr: number;
    bikeLt2Hr: number;
  }) => void;
}) {
  const [distM, setDistM] = React.useState("10000");
  const [hours, setHours] = React.useState("0");
  const [minutes, setMinutes] = React.useState("40");
  const [seconds, setSeconds] = React.useState("0");

  const distNum = Number(distM) || 0;
  const totalSec =
    (Math.max(0, Number(hours) || 0) * 3600) +
    (Math.max(0, Number(minutes) || 0) * 60) +
    Math.max(0, Number(seconds) || 0);

  const preview = React.useMemo(() => {
    if (distNum < 1000 || totalSec < 180) return null;
    const est = estimateRunThresholdsFromRace(distNum, totalSec);
    if (!Number.isFinite(est.vdot) || est.vdot < 20 || est.vdot > 90) return null;
    return {
      ...est,
      d5k: predictRaceTimeSec(est.vdot, 5000),
      d10k: predictRaceTimeSec(est.vdot, 10000),
      dHalf: predictRaceTimeSec(est.vdot, 21098),
      dMarathon: predictRaceTimeSec(est.vdot, 42195),
    };
  }, [distNum, totalSec]);

  function selectPreset(meters: number) {
    setDistM(String(meters));
    if (meters >= 42000 && Number(hours) === 0 && Number(minutes) < 60) {
      setHours("3");
      setMinutes("15");
      setSeconds("0");
    } else if (meters >= 21000 && meters < 42000 && Number(hours) === 0 && Number(minutes) < 55) {
      setHours("1");
      setMinutes("30");
      setSeconds("0");
    } else if (meters === 10000 && Number(hours) > 0) {
      setHours("0");
      setMinutes("40");
      setSeconds("0");
    } else if (meters === 5000 && (Number(hours) > 0 || Number(minutes) > 35)) {
      setHours("0");
      setMinutes("19");
      setSeconds("30");
    }
  }

  function handleApplyRun() {
    if (!preview) return;
    const preset = DISTANCE_PRESETS.find((p) => p.meters === distNum);
    const label = preset ? preset.label : `${(distNum / 1000).toFixed(1)} km`;
    onApplyRun({
      vdot: preview.vdot,
      runLt1PaceSec: preview.runLt1PaceSec,
      runLt2PaceSec: preview.runLt2PaceSec,
      noteHint: `Record ${label} (${formatClock(totalSec)})`,
    });
  }

  function handleApplyHr() {
    if (restingHr >= 30 && maxHr > restingHr + 40) {
      onApplyHr(estimateHrThresholds(restingHr, maxHr));
    }
  }

  return (
    <div className="rounded-xl border border-border bg-secondary/35 p-3 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">Estimer mes seuils depuis un record</span>
        <div className="flex flex-wrap gap-1">
          {DISTANCE_PRESETS.map((p) => (
            <button
              key={p.meters}
              type="button"
              onClick={() => selectPreset(p.meters)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                distNum === p.meters
                  ? "bg-foreground text-background"
                  : "bg-card border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="space-y-1">
          <Label>Distance (m)</Label>
          <Input
            type="number"
            inputMode="numeric"
            min="1000"
            value={distM}
            onChange={(e) => setDistM(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Heures</Label>
          <Input
            type="number"
            inputMode="numeric"
            min="0"
            max="12"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Minutes</Label>
          <Input
            type="number"
            inputMode="numeric"
            min="0"
            max="59"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>Secondes</Label>
          <Input
            type="number"
            inputMode="numeric"
            min="0"
            max="59"
            value={seconds}
            onChange={(e) => setSeconds(e.target.value)}
          />
        </div>
      </div>

      {preview && (
        <div className="space-y-2 rounded-lg border border-border bg-card/70 p-2.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[10px] text-muted-foreground">VDOT</p>
              <p className="font-bold text-sm tabular-nums">{preview.vdot}</p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground">LT1 estimé</p>
              <p className="font-bold text-sm tabular-nums text-emerald-500">
                {formatPace(preview.runLt1PaceSec)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground">LT2 estimé</p>
              <p className="font-bold text-sm tabular-nums text-amber-500">
                {formatPace(preview.runLt2PaceSec)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-[11px] text-muted-foreground tabular-nums">
            <span>5k <strong className="text-foreground">{formatClock(preview.d5k)}</strong></span>
            <span>10k <strong className="text-foreground">{formatClock(preview.d10k)}</strong></span>
            <span>Semi <strong className="text-foreground">{formatClock(preview.dHalf)}</strong></span>
            <span>Marathon <strong className="text-foreground">{formatClock(preview.dMarathon)}</strong></span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handleApplyRun} disabled={!preview}>
          <Calculator className="h-3.5 w-3.5" />
          Appliquer allures &amp; VDOT
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={handleApplyHr}>
          <HeartPulse className="h-3.5 w-3.5" />
          Estimer FC LT1/LT2 (FC repos/max)
        </Button>
      </div>
    </div>
  );
}
