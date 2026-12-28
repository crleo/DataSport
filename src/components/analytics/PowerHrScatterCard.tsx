"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Legend,
} from "recharts";
import type { BikeScatterPoint } from "@/lib/physiology/curves";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function computeLinearLine(pts: Array<{ x: number; y: number }>) {
  if (pts.length < 4) return null;
  const n = pts.length;
  const meanX = pts.reduce((s, p) => s + p.x, 0) / n;
  const meanY = pts.reduce((s, p) => s + p.y, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.x - meanX) * (p.y - meanY);
    den += (p.x - meanX) ** 2;
  }
  if (den <= 1e-6) return null;
  const slope = num / den;
  const intercept = meanY - slope * meanX;
  const xs = pts.map((p) => p.x);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  return {
    slope,
    intercept,
    segment: [
      { x: minX, y: Math.round((slope * minX + intercept) * 10) / 10 },
      { x: maxX, y: Math.round((slope * maxX + intercept) * 10) / 10 },
    ],
  };
}

export function PowerHrScatterCard({
  points,
  lt1Hr,
  lt2Hr,
  lt1Watts,
  lt2Watts,
}: {
  points: BikeScatterPoint[];
  lt1Hr: number;
  lt2Hr: number;
  lt1Watts: number;
  lt2Watts: number;
}) {
  const [excludeMin, setExcludeMin] = React.useState<0 | 10 | 15 | 20>(15);

  const filtered = React.useMemo(
    () =>
      points
        .filter((p) => p.startMin >= excludeMin)
        .map((p) => ({
          x: p.powerW,
          y: p.hr,
          startMin: p.startMin,
          date: p.date,
          title: p.title,
          isRecent30d: p.isRecent30d,
        })),
    [points, excludeMin]
  );

  const recentPts = React.useMemo(() => filtered.filter((p) => p.isRecent30d), [filtered]);
  const olderPts = React.useMemo(() => filtered.filter((p) => !p.isRecent30d), [filtered]);
  const recentTrend = React.useMemo(() => computeLinearLine(recentPts), [recentPts]);
  const olderTrend = React.useMemo(() => computeLinearLine(olderPts), [olderPts]);

  let hrShiftAtLt1: number | null = null;
  if (recentTrend && olderTrend) {
    const hrNew = recentTrend.slope * lt1Watts + recentTrend.intercept;
    const hrOld = olderTrend.slope * lt1Watts + olderTrend.intercept;
    if (Number.isFinite(hrNew) && Number.isFinite(hrOld)) {
      hrShiftAtLt1 = Math.round((hrNew - hrOld) * 10) / 10;
    }
  }

  if (points.length === 0) return null;

  return (
    <Card>
      <CardHeader className="space-y-2.5">
        <div>
          <CardTitle>Nuage Puissance vs FC (1 pt = bloc 5 min stabilisé)</CardTitle>
          <p className="text-[11px] text-muted-foreground mt-1">
            {filtered.length} blocs affichés · hors {excludeMin} premières min d&apos;échauffement
            {hrShiftAtLt1 != null && (
              <span className="ml-1.5 font-semibold text-foreground">
                · Tendance 30j à LT1 ({lt1Watts} W) : {hrShiftAtLt1 > 0 ? `+${hrShiftAtLt1}` : hrShiftAtLt1} bpm
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-muted-foreground font-medium mr-1">Exclure échauffement :</span>
          {([0, 10, 15, 20] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setExcludeMin(m)}
              className={cn(
                "tactile rounded-full border px-2.5 py-0.5 font-semibold cursor-pointer",
                excludeMin === m
                  ? "border-[#c4b5fd]/60 bg-[#c4b5fd]/18 text-[#6d5ca6] dark:text-[#c4b5fd]"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {m === 0 ? "Aucun" : `${m} min`}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent>
        {filtered.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">
            Aucun bloc au-delà de {excludeMin} min. Réduis le filtre d&apos;échauffement.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                <XAxis
                  type="number"
                  dataKey="x"
                  name="Puissance"
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 10 }}
                  unit=" W"
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name="FC"
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 10 }}
                  unit=" bpm"
                />
                <ReferenceLine y={lt1Hr} stroke="#80c4a8" strokeDasharray="4 4" strokeOpacity={0.6} />
                <ReferenceLine y={lt2Hr} stroke="#df8492" strokeDasharray="4 4" strokeOpacity={0.6} />
                <ReferenceLine x={lt1Watts} stroke="#80c4a8" strokeDasharray="4 4" strokeOpacity={0.45} />
                <ReferenceLine x={lt2Watts} stroke="#df8492" strokeDasharray="4 4" strokeOpacity={0.45} />
                <Tooltip
                  contentStyle={{
                    fontSize: 11.5,
                    borderRadius: 12,
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                  }}
                  formatter={(val, name) => {
                    if (typeof val !== "number") return ["—", String(name)];
                    return name === "Puissance" ? [`${Math.round(val)} W`, "Puissance"] : [`${Math.round(val)} bpm`, "FC"];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {olderPts.length > 0 && (
                  <Scatter name="Période antérieure" data={olderPts} fill="#c4b5fd" fillOpacity={0.55} isAnimationActive={false} />
                )}
                {recentPts.length > 0 && (
                  <Scatter name="30 derniers jours" data={recentPts} fill="#ebe0a8" fillOpacity={0.85} isAnimationActive={false} />
                )}
                {olderTrend && (
                  <Scatter
                    name="Tendance antérieure"
                    data={olderTrend.segment}
                    line={{ stroke: "#c4b5fd", strokeWidth: 2, strokeDasharray: "4 3" }}
                    shape={() => null}
                    legendType="none"
                    isAnimationActive={false}
                  />
                )}
                {recentTrend && (
                  <Scatter
                    name="Tendance 30j"
                    data={recentTrend.segment}
                    line={{ stroke: "#ebe0a8", strokeWidth: 2.5 }}
                    shape={() => null}
                    legendType="none"
                    isAnimationActive={false}
                  />
                )}
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
