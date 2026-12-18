"use client";

import * as React from "react";
import { Trash2, Utensils } from "lucide-react";
import type { RacePlanRow } from "@/db/schema";
import type { RaceKmSplit, RaceNutritionPlan } from "@/lib/race/gpx-race-planner";
import { deleteRacePlanAction, pushRaceNutritionToDayAction } from "@/actions/race";
import { formatDuration, formatPace } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function formatClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.round(sec % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

export function RaceSplitsCard({
  plan,
  splits,
  nutrition,
}: {
  plan: RacePlanRow;
  splits: RaceKmSplit[];
  nutrition: RaceNutritionPlan;
}) {
  const [msg, setMsg] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function onPushNutrition() {
    setBusy(true);
    const res = await pushRaceNutritionToDayAction(plan.id);
    setMsg(res.ok ? `Glucides course (${nutrition.totalCarbsG}g) envoyés vers Nutrition (${plan.raceDate}).` : res.message);
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-base">{plan.name}</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              {plan.raceDate} · Chrono estimé : <strong>{formatDuration(plan.targetTimeSec)}</strong> ({formatClock(plan.targetTimeSec)})
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={onPushNutrition} disabled={busy}>
              <Utensils className="h-3.5 w-3.5" />
              Envoyer ravitaillement → Nutrition
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => void deleteRacePlanAction(plan.id)}
              aria-label="Supprimer"
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {msg && <p className="text-emerald-400 font-medium">{msg}</p>}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-lg bg-secondary/50 p-2.5">
              <p className="text-muted-foreground">Glucides totaux</p>
              <p className="font-bold text-base tabular-nums">{nutrition.totalCarbsG} g</p>
              <p className="text-[11px] text-muted-foreground">{nutrition.carbsGPerHour} g/h</p>
            </div>
            <div className="rounded-lg bg-secondary/50 p-2.5">
              <p className="text-muted-foreground">Gels (25g)</p>
              <p className="font-bold text-base tabular-nums">~{nutrition.gelsCount25g}</p>
            </div>
            <div className="rounded-lg bg-secondary/50 p-2.5">
              <p className="text-muted-foreground">Hydratation</p>
              <p className="font-bold text-base tabular-nums">{(nutrition.totalHydrationMl / 1000).toFixed(1)} L</p>
              <p className="text-[11px] text-muted-foreground">{nutrition.hydrationMlPerHour} ml/h</p>
            </div>
            <div className="rounded-lg bg-secondary/50 p-2.5">
              <p className="text-muted-foreground">Flasques 500 ml</p>
              <p className="font-bold text-base tabular-nums">{nutrition.bottlesCount500ml}</p>
            </div>
          </div>

          {nutrition.schedule.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {nutrition.schedule.slice(0, 12).map((s) => (
                <Badge key={s.timeMin} variant="secondary">
                  {s.timeMin}m (km {s.kmApprox}) : {s.intake}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Découpage km par km ({splits.length} segments)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-xs tabular-nums whitespace-nowrap">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="py-1.5 pr-2">Km</th>
                  <th className="py-1.5 pr-2">Pente</th>
                  <th className="py-1.5 pr-2">D+ / D−</th>
                  <th className="py-1.5 pr-2">
                    {plan.sport === "bike" ? "Puissance cible" : "Allure cible"}
                  </th>
                  <th className="py-1.5 text-right">Cumul</th>
                </tr>
              </thead>
              <tbody>
                {splits.map((s) => (
                  <tr key={s.kmIndex} className="border-b border-border/50">
                    <td className="py-1.5 pr-2 font-medium">km {s.kmIndex}</td>
                    <td className="py-1.5 pr-2">
                      {s.avgGradePct > 0 ? `+${s.avgGradePct}%` : `${s.avgGradePct}%`}
                    </td>
                    <td className="py-1.5 pr-2 text-muted-foreground">
                      +{s.elevGainM} / −{s.elevLossM}m
                    </td>
                    <td className="py-1.5 pr-2 font-medium">
                      {plan.sport === "bike" && s.targetPowerW
                        ? `${s.targetPowerW} W (${(3600 / s.targetPaceSecKm).toFixed(1)} km/h)`
                        : formatPace(s.targetPaceSecKm)}
                    </td>
                    <td className="py-1.5 text-right">{formatClock(s.cumSec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
