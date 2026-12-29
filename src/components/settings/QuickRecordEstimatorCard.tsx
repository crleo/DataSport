"use client";

import * as React from "react";
import { Calculator } from "lucide-react";
import {
  estimateBikeFromTest,
  estimateRunFromRecord,
  estimateSwimCss,
} from "@/lib/physiology/performance-estimator";
import { formatPace, formatRaceClock, formatSwimPace, parsePaceInput } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import type { AutoApplyPayload } from "./ActivityAutoEstimatorCard";

const RUN_PRESETS = [
  { label: "5 km", meters: 5000, h: "0", m: "20", s: "0" },
  { label: "10 km", meters: 10000, h: "0", m: "42", s: "0" },
  { label: "Semi", meters: 21098, h: "1", m: "34", s: "0" },
  { label: "Marathon", meters: 42195, h: "3", m: "20", s: "0" },
] as const;

export function QuickRecordEstimatorCard({
  weightKg,
  onApply,
}: {
  weightKg: number;
  onApply: (patch: AutoApplyPayload) => void;
}) {
  const [tab, setTab] = React.useState<"run" | "bike" | "swim">("run");
  const [distM, setDistM] = React.useState("10000");
  const [hours, setHours] = React.useState("0");
  const [minutes, setMinutes] = React.useState("42");
  const [seconds, setSeconds] = React.useState("0");
  const [bikeMode, setBikeMode] = React.useState<"test20" | "ftp60">("test20");
  const [bikeWatts, setBikeWatts] = React.useState("260");
  const [swimMode, setSwimMode] = React.useState<"css400_200" | "single">("css400_200");
  const [t400, setT400] = React.useState("7:00");
  const [t200, setT200] = React.useState("3:20");
  const [swimDist, setSwimDist] = React.useState("1000");
  const [swimTime, setSwimTime] = React.useState("18:00");

  const runSec =
    Math.max(0, Number(hours) || 0) * 3600 +
    Math.max(0, Number(minutes) || 0) * 60 +
    Math.max(0, Number(seconds) || 0);
  const runEst = React.useMemo(() => estimateRunFromRecord(Number(distM) || 0, runSec), [distM, runSec]);
  const bikeEst = React.useMemo(
    () => estimateBikeFromTest({ mode: bikeMode, watts: Number(bikeWatts) || 0, weightKg }),
    [bikeMode, bikeWatts, weightKg]
  );
  const swimCss = React.useMemo(
    () =>
      swimMode === "css400_200"
        ? estimateSwimCss({ mode: "css400_200", t400Sec: parsePaceInput(t400) ?? 0, t200Sec: parsePaceInput(t200) ?? 0 })
        : estimateSwimCss({ mode: "single", distanceM: Number(swimDist) || 0, timeSec: parsePaceInput(swimTime) ?? 0 }),
    [swimMode, t400, t200, swimDist, swimTime]
  );

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-primary" />
          <CardTitle className="text-sm">Renseigner mon record le plus récent</CardTitle>
        </div>
        <div className="inline-flex rounded-md border border-border bg-secondary/40 p-0.5 text-[11px]">
          {([["run", "Course"], ["bike", "Vélo"], ["swim", "Natation"]] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded px-2.5 py-1 cursor-pointer transition-colors ${
                tab === id ? "bg-card text-foreground font-medium" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        {tab === "run" && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {RUN_PRESETS.map((p) => (
                <button
                  key={p.meters}
                  type="button"
                  onClick={() => {
                    setDistM(String(p.meters));
                    setHours(p.h);
                    setMinutes(p.m);
                    setSeconds(p.s);
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer border ${
                    Number(distM) === p.meters
                      ? "bg-foreground text-background border-foreground"
                      : "bg-card border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="space-y-1">
                <Label>Distance (m)</Label>
                <Input type="number" min={1000} value={distM} onChange={(e) => setDistM(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Heures</Label>
                <Input type="number" min={0} max={12} value={hours} onChange={(e) => setHours(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Minutes</Label>
                <Input type="number" min={0} max={59} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Secondes</Label>
                <Input type="number" min={0} max={59} value={seconds} onChange={(e) => setSeconds(e.target.value)} />
              </div>
            </div>
            {runEst && (
              <div className="rounded-xl border border-border bg-secondary/25 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-3 tabular-nums">
                    <span>VDOT <strong>{runEst.vdot}</strong></span>
                    <span>LT1 <strong className="text-emerald-500">{formatPace(runEst.runLt1PaceSec)}</strong></span>
                    <span>LT2 <strong className="text-amber-500">{formatPace(runEst.runLt2PaceSec)}</strong></span>
                    <span>VMA <strong>{runEst.vmaKmh} km/h</strong></span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      onApply({
                        vdot: runEst.vdot,
                        runLt1PaceSec: runEst.runLt1PaceSec,
                        runLt2PaceSec: runEst.runLt2PaceSec,
                        noteHint: `Record ${(Number(distM) / 1000).toFixed(1)} km (${formatRaceClock(runSec)})`,
                      })
                    }
                  >
                    Appliquer
                  </Button>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border/70 pt-2 text-[11px] text-muted-foreground tabular-nums">
                  <span>5k <strong className="text-foreground">{formatRaceClock(runEst.d5kSec)}</strong></span>
                  <span>10k <strong className="text-foreground">{formatRaceClock(runEst.d10kSec)}</strong></span>
                  <span>15k <strong className="text-foreground">{formatRaceClock(runEst.d15kSec)}</strong></span>
                  <span>Semi <strong className="text-foreground">{formatRaceClock(runEst.dHalfSec)}</strong></span>
                  <span>Marathon <strong className="text-foreground">{formatRaceClock(runEst.dMarathonSec)}</strong></span>
                </div>
              </div>
            )}
          </>
        )}

        {tab === "bike" && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-end gap-2">
              <div className="inline-flex rounded-md border border-border bg-secondary/40 p-0.5 text-[11px]">
                <button type="button" onClick={() => setBikeMode("test20")} className={`rounded px-2.5 py-1 cursor-pointer ${bikeMode === "test20" ? "bg-card font-medium" : "text-muted-foreground"}`}>Test 20 min (×0,95)</button>
                <button type="button" onClick={() => setBikeMode("ftp60")} className={`rounded px-2.5 py-1 cursor-pointer ${bikeMode === "ftp60" ? "bg-card font-medium" : "text-muted-foreground"}`}>FTP direct (60 min)</button>
              </div>
              <div className="w-32 space-y-1">
                <Label>Puissance (W)</Label>
                <Input type="number" min={60} max={650} value={bikeWatts} onChange={(e) => setBikeWatts(e.target.value)} />
              </div>
              {bikeEst && (
                <Button type="button" size="sm" onClick={() => onApply({ bikeLt1Watts: bikeEst.lt1Watts, bikeLt2Watts: bikeEst.ftpWatts, noteHint: `Test Vélo (${bikeWatts}W)` })}>
                  Appliquer ({bikeEst.ftpWatts} W)
                </Button>
              )}
            </div>
            {bikeEst && (
              <p className="text-[11px] text-muted-foreground">
                LT1 <strong className="text-emerald-500">{bikeEst.lt1Watts} W</strong> · LT2 / FTP <strong className="text-amber-500">{bikeEst.ftpWatts} W</strong>
                {bikeEst.wPerKg ? ` (${bikeEst.wPerKg} W/kg)` : ""}
              </p>
            )}
          </div>
        )}

        {tab === "swim" && (
          <div className="space-y-2.5">
            <div className="inline-flex rounded-md border border-border bg-secondary/40 p-0.5 text-[11px]">
              <button type="button" onClick={() => setSwimMode("css400_200")} className={`rounded px-2.5 py-1 cursor-pointer ${swimMode === "css400_200" ? "bg-card font-medium" : "text-muted-foreground"}`}>Test CSS (400m + 200m)</button>
              <button type="button" onClick={() => setSwimMode("single")} className={`rounded px-2.5 py-1 cursor-pointer ${swimMode === "single" ? "bg-card font-medium" : "text-muted-foreground"}`}>Chrono unique</button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-end">
              {swimMode === "css400_200" ? (
                <>
                  <div className="space-y-1"><Label>400 m (mm:ss)</Label><Input value={t400} onChange={(e) => setT400(e.target.value)} /></div>
                  <div className="space-y-1"><Label>200 m (mm:ss)</Label><Input value={t200} onChange={(e) => setT200(e.target.value)} /></div>
                </>
              ) : (
                <>
                  <div className="space-y-1"><Label>Distance (m)</Label><Input type="number" value={swimDist} onChange={(e) => setSwimDist(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Temps (mm:ss)</Label><Input value={swimTime} onChange={(e) => setSwimTime(e.target.value)} /></div>
                </>
              )}
              <Button type="button" size="sm" disabled={!swimCss} onClick={() => swimCss && onApply({ swimCssSec100m: swimCss, noteHint: `CSS (${formatSwimPace(swimCss)})` })}>
                Appliquer {swimCss ? formatSwimPace(swimCss) : "—"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
