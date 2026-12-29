"use client";

import * as React from "react";
import { Bike, ChevronDown, Footprints, HeartPulse, Waves } from "lucide-react";
import { formatPace, formatSwimPace, parsePaceInput, roundTo } from "@/lib/utils";
import { estimateHrThresholds } from "@/lib/physiology/zones";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export interface ZonesFormState {
  effectiveDate: string;
  restingHr: string;
  maxHr: string;
  runLt1Hr: string;
  runLt2Hr: string;
  runLt1PaceText: string;
  runLt2PaceText: string;
  vdot: string;
  bikeLt1Hr: string;
  bikeLt2Hr: string;
  bikeLt1Watts: string;
  bikeLt2Watts: string;
  swimCssText: string;
  note: string;
}

function ZoneBar({ z1, z2, z3 }: { z1: string; z2: string; z3: string }) {
  return (
    <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5">
        <p className="text-[10px] font-semibold text-emerald-500">Z1 · Endurance</p>
        <p className="font-medium text-foreground">{z1}</p>
      </div>
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5">
        <p className="text-[10px] font-semibold text-amber-500">Z2 · Tempo / Seuil</p>
        <p className="font-medium text-foreground">{z2}</p>
      </div>
      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5">
        <p className="text-[10px] font-semibold text-rose-500">Z3 · VMA / VO2max</p>
        <p className="font-medium text-foreground">{z3}</p>
      </div>
    </div>
  );
}

export function SportZonesVisualCard({
  state,
  weightKg,
  onChange,
}: {
  state: ZonesFormState;
  weightKg: number;
  onChange: (patch: Partial<ZonesFormState>) => void;
}) {
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  const runLt1Sec = parsePaceInput(state.runLt1PaceText);
  const runLt2Sec = parsePaceInput(state.runLt2PaceText);
  const swimCssSec = parsePaceInput(state.swimCssText);
  const bikeLt1 = Number(state.bikeLt1Watts) || 0;
  const bikeLt2 = Number(state.bikeLt2Watts) || 0;
  const wPerKg = weightKg > 30 && bikeLt2 > 0 ? roundTo(bikeLt2 / weightKg, 2) : null;

  function autoEstimateHr() {
    const rest = Number(state.restingHr) || 50;
    const max = Number(state.maxHr) || 190;
    if (rest >= 30 && max > rest + 40) {
      const est = estimateHrThresholds(rest, max);
      onChange({
        runLt1Hr: String(est.runLt1Hr),
        runLt2Hr: String(est.runLt2Hr),
        bikeLt1Hr: String(est.bikeLt1Hr),
        bikeLt2Hr: String(est.bikeLt2Hr),
      });
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                <Footprints className="h-4 w-4 text-emerald-500" />
                Course à pied
              </span>
              <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
                VDOT {state.vdot || "—"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Seuil aérobie LT1 (mm:ss /km)</Label>
                <Input value={state.runLt1PaceText} onChange={(e) => onChange({ runLt1PaceText: e.target.value })} placeholder="5:00" />
              </div>
              <div className="space-y-1">
                <Label>Seuil lactique LT2 (mm:ss /km)</Label>
                <Input value={state.runLt2PaceText} onChange={(e) => onChange({ runLt2PaceText: e.target.value })} placeholder="4:05" />
              </div>
            </div>
            <ZoneBar
              z1={runLt1Sec ? `> ${formatPace(runLt1Sec)}` : "—"}
              z2={runLt1Sec && runLt2Sec ? `${formatPace(runLt2Sec)} – ${formatPace(runLt1Sec)}` : "—"}
              z3={runLt2Sec ? `< ${formatPace(runLt2Sec)}` : "—"}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                <Bike className="h-4 w-4 text-sky-500" />
                Vélo (Puissance)
              </span>
              <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
                {wPerKg ? `${wPerKg} W/kg` : "—"}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <Label>Seuil aérobie LT1 (W)</Label>
                <Input type="number" value={state.bikeLt1Watts} onChange={(e) => onChange({ bikeLt1Watts: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Seuil FTP / LT2 (W)</Label>
                <Input type="number" value={state.bikeLt2Watts} onChange={(e) => onChange({ bikeLt2Watts: e.target.value })} />
              </div>
            </div>
            <ZoneBar
              z1={bikeLt1 ? `< ${bikeLt1} W` : "—"}
              z2={bikeLt1 && bikeLt2 ? `${bikeLt1} – ${bikeLt2} W` : "—"}
              z3={bikeLt2 ? `> ${bikeLt2} W` : "—"}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Waves className="h-4 w-4 text-cyan-500" />
              Natation (CSS)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="max-w-xs space-y-1">
              <Label>Allure CSS (mm:ss /100m)</Label>
              <Input value={state.swimCssText} onChange={(e) => onChange({ swimCssText: e.target.value })} placeholder="1:45" />
            </div>
            <ZoneBar
              z1={swimCssSec ? `> ${formatSwimPace(swimCssSec + 6)}` : "—"}
              z2={swimCssSec ? `${formatSwimPace(swimCssSec)} – ${formatSwimPace(swimCssSec + 6)}` : "—"}
              z3={swimCssSec ? `< ${formatSwimPace(swimCssSec)}` : "—"}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <HeartPulse className="h-4 w-4 text-rose-500" />
              Fréquence cardiaque
            </CardTitle>
            <Button type="button" size="sm" variant="ghost" onClick={autoEstimateHr}>
              Auto-calculer FC LT1/LT2
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="space-y-1"><Label>FC Repos</Label><Input type="number" value={state.restingHr} onChange={(e) => onChange({ restingHr: e.target.value })} /></div>
            <div className="space-y-1"><Label>FC Max</Label><Input type="number" value={state.maxHr} onChange={(e) => onChange({ maxHr: e.target.value })} /></div>
            <div className="space-y-1">
              <Label>Course LT1 / LT2</Label>
              <div className="flex gap-1">
                <Input type="number" value={state.runLt1Hr} onChange={(e) => onChange({ runLt1Hr: e.target.value })} aria-label="Course FC LT1" />
                <Input type="number" value={state.runLt2Hr} onChange={(e) => onChange({ runLt2Hr: e.target.value })} aria-label="Course FC LT2" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Vélo LT1 / LT2</Label>
              <div className="flex gap-1">
                <Input type="number" value={state.bikeLt1Hr} onChange={(e) => onChange({ bikeLt1Hr: e.target.value })} aria-label="Vélo FC LT1" />
                <Input type="number" value={state.bikeLt2Hr} onChange={(e) => onChange({ bikeLt2Hr: e.target.value })} aria-label="Vélo FC LT2" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
        >
          <span>Paramètres d&apos;historisation &amp; VDOT manuel</span>
          <ChevronDown className={`h-4 w-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
        </button>
        {showAdvanced && (
          <CardContent className="grid gap-3 sm:grid-cols-3 pt-0 text-xs">
            <div className="space-y-1"><Label>Date d&apos;effet</Label><Input type="date" value={state.effectiveDate} onChange={(e) => onChange({ effectiveDate: e.target.value })} /></div>
            <div className="space-y-1"><Label>VDOT</Label><Input type="number" step="0.1" value={state.vdot} onChange={(e) => onChange({ vdot: e.target.value })} /></div>
            <div className="space-y-1"><Label>Note de test</Label><Input placeholder="ex. 10 km route + FTP" value={state.note} onChange={(e) => onChange({ note: e.target.value })} /></div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
