"use client";

import * as React from "react";
import { Activity, Bike, Footprints, HeartPulse, Sparkles, Waves } from "lucide-react";
import {
  analyzePastActivitiesForThresholds,
  type ActivityPerfSummary,
  type ActivityWindow,
} from "@/lib/physiology/performance-estimator";
import { formatPace, formatRaceClock, formatSwimPace } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const WINDOWS: Array<{ id: ActivityWindow; label: string }> = [
  { id: "90d", label: "90 jours" },
  { id: "180d", label: "6 mois" },
  { id: "365d", label: "1 an" },
  { id: "all", label: "Tout" },
];

export interface AutoApplyPayload {
  vdot?: number;
  runLt1PaceSec?: number;
  runLt2PaceSec?: number;
  bikeLt1Watts?: number;
  bikeLt2Watts?: number;
  swimCssSec100m?: number;
  restingHr?: number;
  maxHr?: number;
  runLt1Hr?: number;
  runLt2Hr?: number;
  bikeLt1Hr?: number;
  bikeLt2Hr?: number;
  noteHint?: string;
}

export function ActivityAutoEstimatorCard({
  activities,
  latestRestingHr,
  weightKg,
  restingHr,
  maxHr,
  onApply,
}: {
  activities: ActivityPerfSummary[];
  latestRestingHr: number | null;
  weightKg: number;
  restingHr: number;
  maxHr: number;
  onApply: (patch: AutoApplyPayload) => void;
}) {
  const [window, setWindow] = React.useState<ActivityWindow>("180d");
  const analysis = React.useMemo(
    () =>
      analyzePastActivitiesForThresholds({
        activities, window, weightKg, latestRestingHr,
        fallbackRestingHr: restingHr, fallbackMaxHr: maxHr,
      }),
    [activities, window, weightKg, latestRestingHr, restingHr, maxHr]
  );

  const hasAny = Boolean(analysis.run || analysis.bike || analysis.swim || analysis.hr);

  function applyAll() {
    const patch: AutoApplyPayload = { noteHint: `Calibration auto (${window})` };
    if (analysis.run) {
      Object.assign(patch, {
        vdot: analysis.run.predictions.vdot,
        runLt1PaceSec: analysis.run.predictions.runLt1PaceSec,
        runLt2PaceSec: analysis.run.predictions.runLt2PaceSec,
      });
    }
    if (analysis.bike) Object.assign(patch, { bikeLt1Watts: analysis.bike.lt1Watts, bikeLt2Watts: analysis.bike.ftpWatts });
    if (analysis.swim) patch.swimCssSec100m = analysis.swim.cssSec100m;
    if (analysis.hr) {
      Object.assign(patch, {
        ...(analysis.hr.observedMaxHr ? { maxHr: analysis.hr.observedMaxHr } : {}),
        ...(analysis.hr.latestRestingHr ? { restingHr: analysis.hr.latestRestingHr } : {}),
        runLt1Hr: analysis.hr.runLt1Hr, runLt2Hr: analysis.hr.runLt2Hr,
        bikeLt1Hr: analysis.hr.bikeLt1Hr, bikeLt2Hr: analysis.hr.bikeLt2Hr,
      });
    }
    onApply(patch);
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <CardTitle className="text-sm">Estimation depuis tes activités passées</CardTitle>
          <Badge variant="outline" className="text-[10px]">
            {analysis.scannedCount} séance(s)
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-md border border-border bg-secondary/40 p-0.5 text-[11px]">
            {WINDOWS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setWindow(w.id)}
                className={`rounded px-2 py-0.5 cursor-pointer transition-colors ${
                  window === w.id ? "bg-card text-foreground font-medium" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
          {hasAny && (
            <Button type="button" size="sm" variant="outline" onClick={applyAll}>
              <Sparkles className="h-3.5 w-3.5" />
              Tout appliquer
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        {!hasAny ? (
          <p className="text-muted-foreground">
            Aucune activité récente exploitable sur cette fenêtre. Élargis la période ou renseigne ton record ci-dessous.
          </p>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {analysis.run && (
              <div className="rounded-xl border border-border bg-secondary/25 p-3 space-y-2 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Footprints className="h-4 w-4 text-emerald-500" />
                    <span className="font-semibold">Course · VDOT {analysis.run.predictions.vdot}</span>
                    <span className="text-[11px] text-muted-foreground">
                      ({analysis.run.sourceTitle} · {analysis.run.sourceDistanceKm} km le {analysis.run.sourceDate})
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onApply({
                        vdot: analysis.run!.predictions.vdot,
                        runLt1PaceSec: analysis.run!.predictions.runLt1PaceSec,
                        runLt2PaceSec: analysis.run!.predictions.runLt2PaceSec,
                        noteHint: `Auto Course (${analysis.run!.sourceDate})`,
                      })
                    }
                  >
                    Appliquer Course
                  </Button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-lg border border-border bg-card/70 p-2 text-center tabular-nums">
                  {[
                    ["5 km estimé", analysis.run.predictions.d5kSec],
                    ["10 km estimé", analysis.run.predictions.d10kSec],
                    ["15 km estimé", analysis.run.predictions.d15kSec],
                    ["Semi estimé", analysis.run.predictions.dHalfSec],
                    ["Marathon estimé", analysis.run.predictions.dMarathonSec],
                  ].map(([lbl, sec]) => (
                    <div key={String(lbl)}>
                      <p className="text-[10px] text-muted-foreground">{lbl}</p>
                      <p className="font-bold">{formatRaceClock(Number(sec))}</p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                  <span>LT1 : <strong className="text-emerald-500">{formatPace(analysis.run.predictions.runLt1PaceSec)}</strong></span>
                  <span>LT2 : <strong className="text-amber-500">{formatPace(analysis.run.predictions.runLt2PaceSec)}</strong></span>
                  <span>VMA : <strong className="text-foreground">{analysis.run.predictions.vmaKmh} km/h ({formatPace(analysis.run.predictions.vmaPaceSec)})</strong></span>
                </div>
              </div>
            )}

            {analysis.bike && (
              <div className="rounded-xl border border-border bg-secondary/25 p-3 flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Bike className="h-3.5 w-3.5 text-sky-500" />
                    FTP {analysis.bike.ftpWatts} W{analysis.bike.wPerKg ? ` (${analysis.bike.wPerKg} W/kg)` : ""}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    LT1 {analysis.bike.lt1Watts} W · {analysis.bike.sourceDetail} ({analysis.bike.sourceDate})
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => onApply({ bikeLt1Watts: analysis.bike!.lt1Watts, bikeLt2Watts: analysis.bike!.ftpWatts, noteHint: `Auto FTP (${analysis.bike!.sourceDate})` })}>
                  Appliquer
                </Button>
              </div>
            )}

            {analysis.swim && (
              <div className="rounded-xl border border-border bg-secondary/25 p-3 flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <Waves className="h-3.5 w-3.5 text-cyan-500" />
                    CSS {formatSwimPace(analysis.swim.cssSec100m)}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {analysis.swim.sourceDetail} ({analysis.swim.sourceDate})
                  </p>
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => onApply({ swimCssSec100m: analysis.swim!.cssSec100m, noteHint: `Auto CSS (${analysis.swim!.sourceDate})` })}>
                  Appliquer
                </Button>
              </div>
            )}

            {analysis.hr && (
              <div className="rounded-xl border border-border bg-secondary/25 p-3 flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <HeartPulse className="h-3.5 w-3.5 text-rose-500" />
                    FC LT1/LT2 : {analysis.hr.runLt1Hr} / {analysis.hr.runLt2Hr} bpm
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Max {analysis.hr.observedMaxHr ?? maxHr} bpm · Repos {analysis.hr.latestRestingHr ?? restingHr} bpm
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    onApply({
                      ...(analysis.hr!.observedMaxHr ? { maxHr: analysis.hr!.observedMaxHr } : {}),
                      ...(analysis.hr!.latestRestingHr ? { restingHr: analysis.hr!.latestRestingHr } : {}),
                      runLt1Hr: analysis.hr!.runLt1Hr,
                      runLt2Hr: analysis.hr!.runLt2Hr,
                      bikeLt1Hr: analysis.hr!.bikeLt1Hr,
                      bikeLt2Hr: analysis.hr!.bikeLt2Hr,
                    })
                  }
                >
                  Appliquer
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
