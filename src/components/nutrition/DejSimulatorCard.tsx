"use client";

import * as React from "react";
import type { AthleteProfileRow } from "@/db/schema";
import { computeDailyDej } from "@/lib/nutrition/dej-engine";
import { todayIso } from "@/lib/date";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

/**
 * V2.1 Free DEJ Simulator (D in {1, 7} days) — Bike strictly by Power (W).
 */
export function DejSimulatorCard({ profile }: { profile: AthleteProfileRow }) {
  const [horizon, setHorizon] = React.useState<1 | 7>(1);
  const [weightKg, setWeightKg] = React.useState(String(profile.weightKg));
  const [rawSteps, setRawSteps] = React.useState("7000");
  const [runKm, setRunKm] = React.useState("10");
  const [runMin, setRunMin] = React.useState("50");
  const [bikeWatts, setBikeWatts] = React.useState("200");
  const [bikeMin, setBikeMin] = React.useState("0");
  const [tefMode, setTefMode] = React.useState<"fixed_point" | "real_intake">(profile.tefMode);
  const [intakeKcal, setIntakeKcal] = React.useState("2600");

  const sim = React.useMemo(() => {
    const today = todayIso();
    const wList = [];
    const rMin = Math.max(0, Number(runMin) || 0);
    const rKm = Math.max(0, Number(runKm) || 0);
    if (rMin > 0) {
      wList.push({
        id: "sim-run",
        date: today,
        startedAt: null,
        sport: "run" as const,
        status: "completed" as const,
        title: "Course simulée",
        notes: null,
        plannedDurationSec: null,
        plannedDistanceM: null,
        plannedElevationM: null,
        plannedTss: null,
        structureJson: null,
        durationSec: rMin * 60,
        movingDurationSec: rMin * 60,
        distanceM: rKm * 1000,
        elevationGainM: 0,
        avgHr: null,
        maxHr: null,
        avgPowerW: null,
        normalizedPowerW: null,
        workKj: null,
        avgPaceSecKm: null,
        ngpSecKm: null,
        avgCadence: null,
        tss: null,
        intensityFactor: null,
        trimp: null,
        rpe: null,
        srpe: null,
        caloriesKcal: null,
        strengthSetsJson: null,
        analyticsVersion: 0,
        analyticsJson: null,
        source: "manual" as const,
        externalId: null,
        fileHash: null,
        createdAt: today,
        updatedAt: today,
      });
    }
    const bMin = Math.max(0, Number(bikeMin) || 0);
    const bW = Math.max(0, Number(bikeWatts) || 0);
    if (bMin > 0) {
      wList.push({
        id: "sim-bike",
        date: today,
        startedAt: null,
        sport: "bike" as const,
        status: "completed" as const,
        title: "Vélo simulé (Puissance)",
        notes: null,
        plannedDurationSec: null,
        plannedDistanceM: null,
        plannedElevationM: null,
        plannedTss: null,
        structureJson: null,
        durationSec: bMin * 60,
        movingDurationSec: bMin * 60,
        distanceM: null,
        elevationGainM: 0,
        avgHr: null,
        maxHr: null,
        avgPowerW: bW,
        normalizedPowerW: bW,
        workKj: (bW * bMin * 60) / 1000,
        avgPaceSecKm: null,
        ngpSecKm: null,
        avgCadence: null,
        tss: null,
        intensityFactor: null,
        trimp: null,
        rpe: null,
        srpe: null,
        caloriesKcal: null,
        strengthSetsJson: null,
        analyticsVersion: 0,
        analyticsJson: null,
        source: "manual" as const,
        externalId: null,
        fileHash: null,
        createdAt: today,
        updatedAt: today,
      });
    }

    const entries =
      tefMode === "real_intake"
        ? [
            {
              id: "sim-in",
              date: today,
              loggedAt: today,
              label: "Apports simulés",
              entryType: "direct_kcal" as const,
              source: "manual" as const,
              proteinG: 0,
              carbsMealG: 0,
              carbsEffortG: 0,
              fatG: 0,
              directKcal: Math.max(0, Number(intakeKcal) || 0),
              compositionNote: null,
            },
          ]
        : [];

    return computeDailyDej({
      date: today,
      profile,
      weightKg: Math.max(35, Number(weightKg) || profile.weightKg),
      rawSteps: Math.max(0, Number(rawSteps) || 0),
      workouts: wList,
      metActivities: [],
      entries,
      overrides: { tefMode },
    });
  }, [profile, weightKg, rawSteps, runKm, runMin, bikeWatts, bikeMin, tefMode, intakeKcal]);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>Simulateur libre DEJ (vélo par Puissance uniquement)</CardTitle>
        <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs">
          {([1, 7] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setHorizon(d)}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                horizon === d ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              {d}j
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
          <div className="space-y-1">
            <Label>Poids (kg)</Label>
            <Input type="number" step="0.5" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Pas bruts / jour</Label>
            <Input type="number" value={rawSteps} onChange={(e) => setRawSteps(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Course (km / min)</Label>
            <div className="flex gap-1">
              <Input type="number" value={runKm} onChange={(e) => setRunKm(e.target.value)} placeholder="km" />
              <Input type="number" value={runMin} onChange={(e) => setRunMin(e.target.value)} placeholder="min" />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Vélo (Watts / min)</Label>
            <div className="flex gap-1">
              <Input type="number" value={bikeWatts} onChange={(e) => setBikeWatts(e.target.value)} placeholder="W" />
              <Input type="number" value={bikeMin} onChange={(e) => setBikeMin(e.target.value)} placeholder="min" />
            </div>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Mode TEF</Label>
            <NativeSelect value={tefMode} onChange={(e) => setTefMode(e.target.value as "fixed_point" | "real_intake")}>
              <option value="fixed_point">TEF moyenné — Point fixe S / (1 − τ)</option>
              <option value="real_intake">TEF réelle — sur apports consommés</option>
            </NativeSelect>
          </div>
          {tefMode === "real_intake" && (
            <div className="space-y-1 sm:col-span-2">
              <Label>Apports simulés / jour (kcal)</Label>
              <Input type="number" value={intakeKcal} onChange={(e) => setIntakeKcal(e.target.value)} />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-border">
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">DEJ ({horizon}j)</p>
            <p className="text-lg font-bold tabular-nums">{Math.round(sim.dejKcal * horizon)} kcal</p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">Sport net ({horizon}j)</p>
            <p className="text-lg font-bold tabular-nums">+{Math.round(sim.sportNetKcal * horizon)} kcal</p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">Pas nets / jour</p>
            <p className="text-lg font-bold tabular-nums">{sim.netSteps}</p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">Macros rec. / jour</p>
            <p className="font-semibold tabular-nums">
              G {Math.round(sim.targetMacros.carbsG)}g · P {Math.round(sim.targetMacros.proteinG)}g · L {Math.round(sim.targetMacros.fatG)}g
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
