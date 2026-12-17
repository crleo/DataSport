"use client";

import * as React from "react";
import { Calculator } from "lucide-react";
import { saveThresholdsAction } from "@/actions/settings";
import type { AthleteProfileRow } from "@/db/schema";
import { estimateRunThresholdsFromRace } from "@/lib/physiology/zones";
import { todayIso } from "@/lib/date";
import { formatPace, formatSwimPace } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export function ZonesThresholdsTab({ profile }: { profile: AthleteProfileRow }) {
  const [effectiveDate, setEffectiveDate] = React.useState(todayIso());
  const [runLt1Hr, setRunLt1Hr] = React.useState(String(profile.runLt1Hr));
  const [runLt2Hr, setRunLt2Hr] = React.useState(String(profile.runLt2Hr));
  const [runLt1PaceSec, setRunLt1PaceSec] = React.useState(String(profile.runLt1PaceSec));
  const [runLt2PaceSec, setRunLt2PaceSec] = React.useState(String(profile.runLt2PaceSec));
  const [vdot, setVdot] = React.useState(String(profile.vdot));
  const [bikeLt1Hr, setBikeLt1Hr] = React.useState(String(profile.bikeLt1Hr));
  const [bikeLt2Hr, setBikeLt2Hr] = React.useState(String(profile.bikeLt2Hr));
  const [bikeLt1Watts, setBikeLt1Watts] = React.useState(String(profile.bikeLt1Watts));
  const [bikeLt2Watts, setBikeLt2Watts] = React.useState(String(profile.bikeLt2Watts));
  const [swimCssSec100m, setSwimCssSec100m] = React.useState(String(profile.swimCssSec100m));
  const [restingHr, setRestingHr] = React.useState(String(profile.restingHr));
  const [maxHr, setMaxHr] = React.useState(String(profile.maxHr));
  const [note, setNote] = React.useState("");
  const [raceDistM, setRaceDistM] = React.useState("10000");
  const [raceTimeMin, setRaceTimeMin] = React.useState("40");
  const [status, setStatus] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = React.useState(false);

  function applyVdotEstimate() {
    const dist = Number(raceDistM);
    const sec = Number(raceTimeMin) * 60;
    if (!dist || !sec) return;
    const est = estimateRunThresholdsFromRace(dist, sec);
    setVdot(String(est.vdot));
    setRunLt1PaceSec(String(est.runLt1PaceSec));
    setRunLt2PaceSec(String(est.runLt2PaceSec));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    const res = await saveThresholdsAction({
      effectiveDate,
      runLt1Hr,
      runLt2Hr,
      runLt1PaceSec,
      runLt2PaceSec,
      vdot,
      bikeLt1Hr,
      bikeLt2Hr,
      bikeLt1Watts,
      bikeLt2Watts,
      swimCssSec100m,
      restingHr,
      maxHr,
      note: note || null,
    });
    setStatus(res);
    setSaving(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Modèle 3 Zones : Z1 (&lt; LT1) · Z2 (LT1–LT2) · Z3 (&gt; LT2)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Date d&apos;effet (historique)</Label>
              <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>FC Repos (bpm)</Label>
              <Input type="number" value={restingHr} onChange={(e) => setRestingHr(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>FC Max (bpm)</Label>
              <Input type="number" value={maxHr} onChange={(e) => setMaxHr(e.target.value)} required />
            </div>
          </div>

          <div className="rounded-lg bg-secondary/50 p-3 flex flex-wrap items-end gap-2">
            <div className="space-y-1">
              <Label>Course récente (m)</Label>
              <Input className="w-28" type="number" value={raceDistM} onChange={(e) => setRaceDistM(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Chrono (min)</Label>
              <Input className="w-24" type="number" step="0.1" value={raceTimeMin} onChange={(e) => setRaceTimeMin(e.target.value)} />
            </div>
            <Button type="button" variant="outline" size="sm" onClick={applyVdotEstimate}>
              <Calculator className="h-3.5 w-3.5" />
              Estimer VDOT &amp; allures
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-5">
            <div className="space-y-1">
              <Label>Course FC LT1</Label>
              <Input type="number" value={runLt1Hr} onChange={(e) => setRunLt1Hr(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Course FC LT2</Label>
              <Input type="number" value={runLt2Hr} onChange={(e) => setRunLt2Hr(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Allure LT1 (s/km)</Label>
              <Input type="number" value={runLt1PaceSec} onChange={(e) => setRunLt1PaceSec(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">{formatPace(Number(runLt1PaceSec))}</p>
            </div>
            <div className="space-y-1">
              <Label>Allure LT2 (s/km)</Label>
              <Input type="number" value={runLt2PaceSec} onChange={(e) => setRunLt2PaceSec(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">{formatPace(Number(runLt2PaceSec))}</p>
            </div>
            <div className="space-y-1">
              <Label>VDOT</Label>
              <Input type="number" step="0.1" value={vdot} onChange={(e) => setVdot(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-5">
            <div className="space-y-1">
              <Label>Vélo FC LT1</Label>
              <Input type="number" value={bikeLt1Hr} onChange={(e) => setBikeLt1Hr(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Vélo FC LT2</Label>
              <Input type="number" value={bikeLt2Hr} onChange={(e) => setBikeLt2Hr(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Vélo LT1 (W)</Label>
              <Input type="number" value={bikeLt1Watts} onChange={(e) => setBikeLt1Watts(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Vélo LT2 / FTP (W)</Label>
              <Input type="number" value={bikeLt2Watts} onChange={(e) => setBikeLt2Watts(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>CSS Natation (s/100m)</Label>
              <Input type="number" value={swimCssSec100m} onChange={(e) => setSwimCssSec100m(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">{formatSwimPace(Number(swimCssSec100m))}</p>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Note de test / contexte</Label>
            <Input
              placeholder="ex. Test terrain 20 min FTP + 10 km route"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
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
          {saving ? "Enregistrement..." : "Enregistrer et historiser"}
        </Button>
      </div>
    </form>
  );
}
