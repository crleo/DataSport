"use client";

import * as React from "react";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutLapData } from "@/lib/schemas/workout";
import { cn, formatDuration, formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function SessionSplitsTable({
  watchLaps,
  autoSplits,
  sport,
}: {
  watchLaps: WorkoutLapData[];
  autoSplits: WorkoutLapData[];
  sport: SportType;
}) {
  const hasLaps = watchLaps.length > 0;
  const hasAuto = autoSplits.length > 0;
  const [mode, setMode] = React.useState<"laps" | "auto">(hasLaps ? "laps" : "auto");

  if (!hasLaps && !hasAuto) return null;

  const rows = mode === "laps" && hasLaps ? watchLaps : autoSplits;
  const isRun = sport === "run";
  const hasStride = rows.some((r) => r.avgStrideLengthM != null);
  const hasVrOrGct = rows.some((r) => r.avgVerticalRatioPct != null || r.avgGctMs != null);

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>
          Splits &amp; Intervalles ({rows.length})
        </CardTitle>
        {hasLaps && hasAuto && (
          <div className="inline-flex rounded-xl border border-border bg-secondary/60 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMode("laps")}
              className={cn(
                "rounded-lg px-2.5 py-1 font-semibold cursor-pointer transition-colors",
                mode === "laps" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              )}
            >
              Tours montre (.fit)
            </button>
            <button
              type="button"
              onClick={() => setMode("auto")}
              className={cn(
                "rounded-lg px-2.5 py-1 font-semibold cursor-pointer transition-colors",
                mode === "auto" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              )}
            >
              Splits {sport === "bike" ? "5 km" : "1 km"}
            </button>
          </div>
        )}
      </CardHeader>

      <CardContent className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border text-left text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 px-2">Dist.</th>
              <th className="py-2 px-2">Durée</th>
              <th className="py-2 px-2">{isRun ? "Allure" : "Puiss."}</th>
              <th className="py-2 px-2">FC</th>
              <th className="py-2 px-2">Cad.</th>
              {isRun && hasStride && <th className="py-2 px-2">Foulée</th>}
              {isRun && hasVrOrGct && <th className="py-2 px-2">RV / GCT</th>}
              <th className="py-2 pl-2 text-right">D+</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 tabular-nums">
            {rows.map((lap) => (
              <tr key={lap.index} className="hover:bg-secondary/35 transition-colors">
                <td className="py-2 pr-2 font-bold text-muted-foreground">{lap.index}</td>
                <td className="py-2 px-2">
                  {lap.distanceM != null ? `${(lap.distanceM / 1000).toFixed(2)} km` : "—"}
                </td>
                <td className="py-2 px-2">{formatDuration(lap.durationSec)}</td>
                <td className="py-2 px-2 font-semibold">
                  {isRun
                    ? lap.avgPaceSecKm
                      ? formatPace(lap.avgPaceSecKm)
                      : "—"
                    : lap.avgPowerW
                      ? `${lap.avgPowerW} W`
                      : "—"}
                </td>
                <td className="py-2 px-2">{lap.avgHr ? `${Math.round(lap.avgHr)}` : "—"}</td>
                <td className="py-2 px-2">{lap.avgCadence ? `${Math.round(lap.avgCadence)}` : "—"}</td>
                {isRun && hasStride && (
                  <td className="py-2 px-2">
                    {lap.avgStrideLengthM != null ? `${lap.avgStrideLengthM.toFixed(2)} m` : "—"}
                  </td>
                )}
                {isRun && hasVrOrGct && (
                  <td className="py-2 px-2 text-muted-foreground">
                    {lap.avgVerticalRatioPct != null ? `${lap.avgVerticalRatioPct}%` : ""}
                    {lap.avgVerticalRatioPct != null && lap.avgGctMs != null ? " · " : ""}
                    {lap.avgGctMs != null ? `${lap.avgGctMs}ms` : ""}
                    {lap.avgVerticalRatioPct == null && lap.avgGctMs == null ? "—" : ""}
                  </td>
                )}
                <td className="py-2 pl-2 text-right text-muted-foreground">
                  {lap.elevationGainM != null ? `+${lap.elevationGainM}m` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
