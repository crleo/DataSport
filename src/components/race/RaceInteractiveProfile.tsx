"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";
import type { RaceProfilePoint } from "@/lib/race/gpx-race-planner";
import type { RouteSegment } from "@/lib/import/gps-utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RaceElevationChart } from "./RaceElevationChart";

const LeafletRouteCanvas = dynamic(
  () => import("@/components/maps/LeafletRouteCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full rounded-xl bg-secondary/40 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        Chargement de la carte du parcours GPX…
      </div>
    ),
  }
);

export function RaceInteractiveProfile({
  points,
  distanceM,
  elevationGainM,
  elevationLossM,
}: {
  points: RaceProfilePoint[];
  distanceM: number;
  elevationGainM: number;
  elevationLossM: number;
}) {
  const [hoverKm, setHoverKm] = React.useState<number | null>(null);

  const gpsPoints = React.useMemo(
    () =>
      points.filter(
        (p): p is Required<RaceProfilePoint> =>
          typeof p.lat === "number" &&
          typeof p.lon === "number" &&
          Number.isFinite(p.lat) &&
          Number.isFinite(p.lon)
      ),
    [points]
  );

  const segments = React.useMemo<RouteSegment[]>(() => {
    const out: RouteSegment[] = [];
    for (let i = 1; i < gpsPoints.length; i++) {
      const prev = gpsPoints[i - 1];
      const cur = gpsPoints[i];
      const dKm = Math.max(0.01, cur.km - prev.km);
      const gradePct = ((cur.ele - prev.ele) / (dKm * 1000)) * 100;
      const color =
        gradePct > 4 ? "#df8492" : gradePct > 1.5 ? "#ebe0a8" : "#80c4a8";
      out.push({
        from: [prev.lat, prev.lon],
        to: [cur.lat, cur.lon],
        color,
      });
    }
    return out;
  }, [gpsPoints]);

  const hoveredCoord = React.useMemo<[number, number] | null>(() => {
    if (hoverKm == null || gpsPoints.length === 0) return null;
    let best = gpsPoints[0];
    let bestDiff = Math.abs(best.km - hoverKm);
    for (const p of gpsPoints) {
      const d = Math.abs(p.km - hoverKm);
      if (d < bestDiff) {
        best = p;
        bestDiff = d;
      }
    }
    return [best.lat, best.lon];
  }, [hoverKm, gpsPoints]);

  return (
    <div className="space-y-4">
      {gpsPoints.length >= 2 && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#80c4a8]" />
              Tracé GPX (coloré par pente)
            </CardTitle>
            <div className="inline-flex items-center gap-2 text-[10.5px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#80c4a8]" />
                Plat/Descente
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#ebe0a8]" />
                Faux plat
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#df8492]" />
                Montée &gt;4%
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <LeafletRouteCanvas
              segments={segments}
              startCoord={[gpsPoints[0].lat, gpsPoints[0].lon]}
              endCoord={[
                gpsPoints[gpsPoints.length - 1].lat,
                gpsPoints[gpsPoints.length - 1].lon,
              ]}
              hoveredCoord={hoveredCoord}
              className="h-64 w-full rounded-xl overflow-hidden"
            />
            <p className="text-[10.5px] text-muted-foreground">
              Survole le profil altimétrique pour localiser chaque kilomètre sur la carte.
            </p>
          </CardContent>
        </Card>
      )}

      <RaceElevationChart
        points={points}
        distanceM={distanceM}
        elevationGainM={elevationGainM}
        elevationLossM={elevationLossM}
        onHoverKm={gpsPoints.length >= 2 ? setHoverKm : undefined}
      />
    </div>
  );
}
