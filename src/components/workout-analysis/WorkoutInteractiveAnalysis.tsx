"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";
import type { SportType } from "@/lib/schemas/settings";
import type {
  WorkoutDurabilityData,
  WorkoutLapData,
  WorkoutStreamsData,
} from "@/lib/schemas/workout";
import type { AutoIntervalResult } from "@/lib/physiology/laps";
import {
  buildColoredSegments,
  extractGpsRoutePoints,
  extractKmMarkers,
  type RouteColorMetric,
} from "@/lib/import/gps-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SessionMultiChart } from "./SessionMultiChart";
import { SessionDurabilityCard } from "./SessionDurabilityCard";
import { SessionSplitsTable } from "./SessionSplitsTable";

const LeafletRouteCanvas = dynamic(
  () => import("@/components/maps/LeafletRouteCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 w-full rounded-xl bg-secondary/40 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        Chargement de la carte GPS…
      </div>
    ),
  }
);

const COLOR_LABELS: Record<RouteColorMetric, string> = {
  pace: "Allure",
  power: "Puissance",
  hr: "FC",
  grade: "Pente",
};

export function WorkoutInteractiveAnalysis({
  streams,
  sport,
  durability,
  decouplingPct,
  watchLaps,
  autoSplits,
  autoIntervals,
}: {
  streams: WorkoutStreamsData | null;
  sport: SportType;
  durability?: WorkoutDurabilityData;
  decouplingPct: number | null;
  watchLaps: WorkoutLapData[];
  autoSplits: WorkoutLapData[];
  autoIntervals: AutoIntervalResult;
}) {
  const routePoints = React.useMemo(
    () => extractGpsRoutePoints(streams, 420),
    [streams]
  );

  const availableMetrics = React.useMemo<RouteColorMetric[]>(() => {
    if (routePoints.length < 2) return [];
    const list: RouteColorMetric[] = [];
    if (sport === "run" && routePoints.some((p) => p.pace != null)) list.push("pace");
    if (routePoints.some((p) => p.power != null)) list.push("power");
    if (routePoints.some((p) => p.hr != null)) list.push("hr");
    if (routePoints.some((p) => p.gradePct != null)) list.push("grade");
    if (list.length === 0) list.push("grade");
    return list;
  }, [routePoints, sport]);

  const [colorMetric, setColorMetric] = React.useState<RouteColorMetric>(
    () => availableMetrics[0] ?? "grade"
  );
  const [hoverTimeSec, setHoverTimeSec] = React.useState<number | null>(null);
  const [zoomRange, setZoomRange] = React.useState<{ startSec: number; endSec: number } | null>(null);
  const [zoomLabel, setZoomLabel] = React.useState<string | null>(null);

  const segments = React.useMemo(
    () => buildColoredSegments(routePoints, colorMetric),
    [routePoints, colorMetric]
  );
  const kmMarkers = React.useMemo(() => extractKmMarkers(routePoints), [routePoints]);

  const hoveredCoord = React.useMemo<[number, number] | null>(() => {
    if (hoverTimeSec == null || routePoints.length === 0) return null;
    let best = routePoints[0];
    let bestDiff = Math.abs(best.tSec - hoverTimeSec);
    for (const p of routePoints) {
      const diff = Math.abs(p.tSec - hoverTimeSec);
      if (diff < bestDiff) {
        best = p;
        bestDiff = diff;
      }
    }
    return [best.lat, best.lon];
  }, [hoverTimeSec, routePoints]);

  const highlightCoords = React.useMemo<Array<[number, number]> | null>(() => {
    if (!zoomRange || routePoints.length < 2) return null;
    const pts = routePoints
      .filter((p) => p.tSec >= zoomRange.startSec && p.tSec <= zoomRange.endSec)
      .map((p): [number, number] => [p.lat, p.lon]);
    return pts.length >= 2 ? pts : null;
  }, [zoomRange, routePoints]);

  return (
    <div className="space-y-4">
      {routePoints.length >= 2 && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#80c4a8]" />
              Carte GPS interactive
            </CardTitle>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex rounded-lg border border-border p-0.5 text-[11px]">
                {availableMetrics.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setColorMetric(m)}
                    className={`rounded-md px-2 py-0.5 cursor-pointer ${
                      colorMetric === m
                        ? "bg-secondary font-semibold text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {COLOR_LABELS[m]}
                  </button>
                ))}
              </div>
              <div className="hidden sm:inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-[#80c4a8]" />
                <span>Z1</span>
                <span className="h-2 w-2 rounded-full bg-[#ebe0a8]" />
                <span>Z2</span>
                <span className="h-2 w-2 rounded-full bg-[#df8492]" />
                <span>Z3</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <LeafletRouteCanvas
              segments={segments}
              startCoord={[routePoints[0].lat, routePoints[0].lon]}
              endCoord={[
                routePoints[routePoints.length - 1].lat,
                routePoints[routePoints.length - 1].lon,
              ]}
              kmMarkers={kmMarkers}
              hoveredCoord={hoveredCoord}
              highlightCoords={highlightCoords}
            />
            <p className="text-[10.5px] text-muted-foreground">
              Survole le graphique pour déplacer le curseur, ou clique un lap ci-dessous pour surligner le segment.
            </p>
          </CardContent>
        </Card>
      )}

      <SessionMultiChart
        streams={streams}
        sport={sport}
        zoomRange={zoomRange}
        zoomLabel={zoomLabel}
        onChangeZoom={(r) => {
          setZoomRange(r);
          setZoomLabel(r ? "Zoom graphique" : null);
        }}
        onHoverTimeSec={routePoints.length >= 2 ? setHoverTimeSec : undefined}
      />

      <SessionDurabilityCard
        durability={durability}
        decouplingPct={decouplingPct}
        sport={sport}
      />

      <SessionSplitsTable
        watchLaps={watchLaps}
        autoSplits={autoSplits}
        autoIntervals={autoIntervals}
        streams={streams}
        sport={sport}
        selectedRange={zoomRange}
        onSelectRange={(sel) => {
          if (!sel) {
            setZoomRange(null);
            setZoomLabel(null);
          } else {
            setZoomRange({ startSec: sel.startSec, endSec: sel.endSec });
            setZoomLabel(sel.label);
          }
        }}
      />
    </div>
  );
}
