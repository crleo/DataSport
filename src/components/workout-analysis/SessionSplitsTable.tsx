"use client";

import * as React from "react";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutLapData, WorkoutStreamsData } from "@/lib/schemas/workout";
import {
  computeDistanceSplits,
  computeDurationSplits,
  type AutoIntervalResult,
  type IntervalKind,
} from "@/lib/physiology/laps";
import { cn, formatDuration, formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type SplitMode = "watch" | "intervals" | "distance" | "duration";

const DIST_PRESETS_RUN = [
  { m: 400, label: "400m" },
  { m: 500, label: "500m" },
  { m: 1000, label: "1 km" },
  { m: 2000, label: "2 km" },
  { m: 5000, label: "5 km" },
];
const DIST_PRESETS_BIKE = [
  { m: 1000, label: "1 km" },
  { m: 2000, label: "2 km" },
  { m: 5000, label: "5 km" },
  { m: 10000, label: "10 km" },
];
const DUR_PRESETS = [
  { sec: 60, label: "1m" },
  { sec: 120, label: "2m" },
  { sec: 300, label: "5m" },
  { sec: 600, label: "10m" },
  { sec: 900, label: "15m" },
  { sec: 1800, label: "30m" },
];

const KIND_BADGE: Record<IntervalKind, string> = {
  work: "bg-[#df8492]/20 text-[#df8492] border-[#df8492]/40",
  warmup: "bg-[#80c4a8]/15 text-[#2e7d5f] dark:text-[#80c4a8] border-[#80c4a8]/35",
  recovery: "bg-[#ebe0a8]/15 text-[#8a6d1f] dark:text-[#ebe0a8] border-[#ebe0a8]/35",
  cooldown: "bg-[#c4b5fd]/15 text-[#6d5ca6] dark:text-[#c4b5fd] border-[#c4b5fd]/35",
  steady: "bg-secondary text-muted-foreground border-border",
};

export function SessionSplitsTable({
  watchLaps,
  autoSplits,
  autoIntervals,
  streams,
  sport,
  selectedRange = null,
  onSelectRange,
}: {
  watchLaps: WorkoutLapData[];
  autoSplits: WorkoutLapData[];
  autoIntervals: AutoIntervalResult;
  streams: WorkoutStreamsData | null;
  sport: SportType;
  selectedRange?: { startSec: number; endSec: number } | null;
  onSelectRange?: (range: { startSec: number; endSec: number; label: string } | null) => void;
}) {
  const hasWatch = watchLaps.length > 0;
  const hasStreams = Boolean(streams && streams.t.length >= 10);

  const [mode, setMode] = React.useState<SplitMode>(() => {
    if (watchLaps.length > 1) return "watch";
    if (autoIntervals.hasStructuredEfforts) return "intervals";
    if (hasStreams || autoSplits.length > 0) return "distance";
    return "watch";
  });
  const [distM, setDistM] = React.useState(sport === "bike" ? 5000 : 1000);
  const [durSec, setDurSec] = React.useState(300);

  const distPresets = sport === "bike" ? DIST_PRESETS_BIKE : DIST_PRESETS_RUN;

  const rows = React.useMemo(() => {
    if (mode === "watch") return watchLaps.map((l) => ({ ...l, label: `Tour #${l.index}`, kind: undefined as IntervalKind | undefined }));
    if (mode === "intervals") return autoIntervals.intervals;
    if (mode === "duration") {
      return computeDurationSplits(streams, sport, durSec).map((l) => ({
        ...l,
        label: `Bloc #${l.index}`,
        kind: undefined as IntervalKind | undefined,
      }));
    }
    const base =
      hasStreams && distM !== (sport === "bike" ? 5000 : 1000)
        ? computeDistanceSplits(streams, sport, distM)
        : autoSplits.length > 0
          ? autoSplits
          : computeDistanceSplits(streams, sport, distM);
    return base.map((l) => ({ ...l, label: `#${l.index}`, kind: undefined as IntervalKind | undefined }));
  }, [mode, watchLaps, autoIntervals.intervals, streams, sport, durSec, distM, autoSplits, hasStreams]);

  if (!hasWatch && !hasStreams && autoSplits.length === 0) return null;

  const isRun = sport === "run";
  const hasStride = rows.some((r) => r.avgStrideLengthM != null);
  const hasVrOrGct = rows.some((r) => r.avgVerticalRatioPct != null || r.avgGctMs != null);

  return (
    <Card>
      <CardHeader className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Découpage, Laps &amp; Intervalles ({rows.length})</CardTitle>
            {onSelectRange && (
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Clique une ligne pour zoomer ce segment sur le graphique et la carte GPS
              </p>
            )}
          </div>
          <div className="inline-flex flex-wrap rounded-xl border border-border bg-secondary/60 p-0.5 text-[11px]">
            {hasWatch && (
              <button type="button" onClick={() => setMode("watch")} className={cn("rounded-lg px-2.5 py-1 font-semibold cursor-pointer", mode === "watch" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground")}>
                Tours montre ({watchLaps.length})
              </button>
            )}
            {autoIntervals.intervals.length > 0 && (
              <button type="button" onClick={() => setMode("intervals")} className={cn("rounded-lg px-2.5 py-1 font-semibold cursor-pointer", mode === "intervals" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground")}>
                Intervalles auto
              </button>
            )}
            {(hasStreams || autoSplits.length > 0) && (
              <button type="button" onClick={() => setMode("distance")} className={cn("rounded-lg px-2.5 py-1 font-semibold cursor-pointer", mode === "distance" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground")}>
                Distance
              </button>
            )}
            {hasStreams && (
              <button type="button" onClick={() => setMode("duration")} className={cn("rounded-lg px-2.5 py-1 font-semibold cursor-pointer", mode === "duration" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground")}>
                Durée
              </button>
            )}
          </div>
        </div>

        {mode === "distance" && hasStreams && (
          <div className="flex flex-wrap items-center gap-1">
            {distPresets.map((p) => (
              <button key={p.m} type="button" onClick={() => setDistM(p.m)} className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-medium cursor-pointer", distM === p.m ? "border-[#c4b5fd] bg-[#c4b5fd]/18 text-foreground font-semibold" : "border-border text-muted-foreground")}>
                {p.label}
              </button>
            ))}
          </div>
        )}

        {mode === "duration" && hasStreams && (
          <div className="flex flex-wrap items-center gap-1">
            {DUR_PRESETS.map((p) => (
              <button key={p.sec} type="button" onClick={() => setDurSec(p.sec)} className={cn("rounded-full border px-2.5 py-0.5 text-[11px] font-medium cursor-pointer", durSec === p.sec ? "border-[#c4b5fd] bg-[#c4b5fd]/18 text-foreground font-semibold" : "border-border text-muted-foreground")}>
                {p.label}
              </button>
            ))}
          </div>
        )}

        {mode === "intervals" && autoIntervals.workSummary && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#df8492]/30 bg-[#df8492]/10 px-3 py-1.5 text-[11px] tabular-nums">
            <span className="font-bold text-[#df8492]">
              {autoIntervals.workSummary.count} effort(s) détecté(s)
            </span>
            <span>Total {formatDuration(autoIntervals.workSummary.totalDurationSec)}</span>
            {autoIntervals.workSummary.totalDistanceM > 0 && (
              <span>{(autoIntervals.workSummary.totalDistanceM / 1000).toFixed(2)} km</span>
            )}
            {isRun && autoIntervals.workSummary.avgPaceSecKm && (
              <span>Moy. {formatPace(autoIntervals.workSummary.avgPaceSecKm)}</span>
            )}
            {!isRun && autoIntervals.workSummary.avgPowerW && (
              <span>Moy. {autoIntervals.workSummary.avgPowerW} W</span>
            )}
            {autoIntervals.workSummary.avgHr && <span>FC {autoIntervals.workSummary.avgHr} bpm</span>}
          </div>
        )}
      </CardHeader>

      <CardContent className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border text-left text-[10px] uppercase tracking-wider text-muted-foreground">
              <th className="py-2 pr-2">Segment</th>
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
            {rows.map((lap) => {
              const endSec = lap.startSec + lap.durationSec;
              const isSelected =
                selectedRange != null &&
                Math.abs(selectedRange.startSec - lap.startSec) <= 3 &&
                Math.abs(selectedRange.endSec - endSec) <= 3;

              return (
                <tr
                  key={`${mode}-${lap.index}-${lap.startSec}`}
                  onClick={() =>
                    onSelectRange?.(isSelected ? null : { startSec: lap.startSec, endSec, label: lap.label })
                  }
                  className={cn(
                    "transition-colors",
                    onSelectRange ? "cursor-pointer" : "",
                    isSelected ? "bg-[#c4b5fd]/18" : "hover:bg-secondary/35"
                  )}
                >
                  <td className="py-2 pr-2 font-bold">
                    {lap.kind ? (
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${KIND_BADGE[lap.kind]}`}>
                        {lap.label}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">{lap.label}</span>
                    )}
                  </td>
                  <td className="py-2 px-2">{lap.distanceM != null ? `${(lap.distanceM / 1000).toFixed(2)} km` : "—"}</td>
                  <td className="py-2 px-2">{formatDuration(lap.durationSec)}</td>
                  <td className="py-2 px-2 font-semibold">
                    {isRun ? (lap.avgPaceSecKm ? formatPace(lap.avgPaceSecKm) : "—") : lap.avgPowerW ? `${lap.avgPowerW} W` : "—"}
                  </td>
                  <td className="py-2 px-2">{lap.avgHr ? `${Math.round(lap.avgHr)}` : "—"}</td>
                  <td className="py-2 px-2">{lap.avgCadence ? `${Math.round(lap.avgCadence)}` : "—"}</td>
                  {isRun && hasStride && <td className="py-2 px-2">{lap.avgStrideLengthM != null ? `${lap.avgStrideLengthM.toFixed(2)} m` : "—"}</td>}
                  {isRun && hasVrOrGct && (
                    <td className="py-2 px-2 text-muted-foreground">
                      {[lap.avgVerticalRatioPct != null ? `${lap.avgVerticalRatioPct}%` : null, lap.avgGctMs != null ? `${lap.avgGctMs}ms` : null].filter(Boolean).join(" · ") || "—"}
                    </td>
                  )}
                  <td className="py-2 pl-2 text-right text-muted-foreground">{lap.elevationGainM != null ? `+${lap.elevationGainM}m` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
