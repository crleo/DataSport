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
import type { RunScatterPoint } from "@/lib/physiology/curves";
import { cn, formatPace } from "@/lib/utils";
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

export function PaceHrScatterCard({
  points,
  lt1Hr,
  lt2Hr,
  lt1PaceSec,
  lt2PaceSec,
}: {
  points: RunScatterPoint[];
  lt1Hr: number;
  lt2Hr: number;
  lt1PaceSec: number;
  lt2PaceSec: number;
}) {
  const [excludeKm, setExcludeKm] = React.useState<0 | 1 | 2 | 3 | 5>(3);
  const [paceMode, setPaceMode] = React.useState<"real" | "gap">("gap");

  const filtered = React.useMemo(
    () =>
      points
        .filter((p) => p.kmIndex > excludeKm)
        .map((p) => ({
          x: paceMode === "gap" ? p.gapSecKm : p.paceSecKm,
          y: p.hr,
          kmIndex: p.kmIndex,
          date: p.date,
          title: p.title,
          isRecent30d: p.isRecent30d,
        })),
    [points, excludeKm, paceMode]
  );

  const recentPts = React.useMemo(() => filtered.filter((p) => p.isRecent30d), [filtered]);
  const olderPts = React.useMemo(() => filtered.filter((p) => !p.isRecent30d), [filtered]);

  const recentTrend = React.useMemo(() => computeLinearLine(recentPts), [recentPts]);
  const olderTrend = React.useMemo(() => computeLinearLine(olderPts), [olderPts]);

  // Estimate HR difference at LT1 pace between recent 30d and older baseline
  let hrShiftAtLt1: number | null = null;
  if (recentTrend && olderTrend) {
    const hrNew = recentTrend.slope * lt1PaceSec + recentTrend.intercept;
    const hrOld = olderTrend.slope * lt1PaceSec + olderTrend.intercept;
    if (Number.isFinite(hrNew) && Number.isFinite(hrOld)) {
      hrShiftAtLt1 = Math.round((hrNew - hrOld) * 10) / 10;
    }
  }

  if (points.length === 0) return null;

  return (
    <Card>
      <CardHeader className="space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle>Nuage Allure vs FC (1 pt = 1 km stabilisé)</CardTitle>
            <p className="text-[11px] text-muted-foreground mt-1">
              {filtered.length} km affichés · hors km 1 à {excludeKm} (biais d&apos;échauffement exclu)
              {hrShiftAtLt1 != null && (
                <span className="ml-1.5 font-semibold text-foreground">
                  · Tendance 30j à LT1 : {hrShiftAtLt1 > 0 ? `+${hrShiftAtLt1}` : hrShiftAtLt1} bpm
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <div className="inline-flex rounded-xl border border-border bg-secondary/60 p-0.5">
              {(["real", "gap"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaceMode(m)}
                  className={cn(
                    "rounded-lg px-2 py-0.5 font-semibold cursor-pointer",
                    paceMode === m ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
                  )}
                >
                  {m === "real" ? "Allure réelle" : "GAP (pente)"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-muted-foreground font-medium mr-1">Exclure échauffement :</span>
          {([0, 1, 2, 3, 5] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setExcludeKm(k)}
              className={cn(
                "tactile rounded-full border px-2.5 py-0.5 font-semibold cursor-pointer",
                excludeKm === k
                  ? "border-[#c4b5fd]/60 bg-[#c4b5fd]/18 text-[#6d5ca6] dark:text-[#c4b5fd]"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {k === 0 ? "Aucun" : `${k} km`}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent>
        {filtered.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">
            Aucun km au-delà du km {excludeKm}. Réduis le filtre d&apos;échauffement.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                <XAxis
                  type="number"
                  dataKey="x"
                  name="Allure"
                  reversed
                  domain={["auto", "auto"]}
                  tick={{ fontSize: 10 }}
                  tickFormatter={(v: number) => formatPace(v).replace(" /km", "")}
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
                <ReferenceLine x={lt1PaceSec} stroke="#80c4a8" strokeDasharray="4 4" strokeOpacity={0.45} />
                <ReferenceLine x={lt2PaceSec} stroke="#df8492" strokeDasharray="4 4" strokeOpacity={0.45} />
                <Tooltip
                  contentStyle={{
                    fontSize: 11.5,
                    borderRadius: 12,
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                  }}
                  formatter={(val, name) => {
                    if (typeof val !== "number") return ["—", String(name)];
                    if (name === "Allure") return [formatPace(val), paceMode === "gap" ? "GAP" : "Allure"];
                    return [`${Math.round(val)} bpm`, "FC"];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {olderPts.length > 0 && (
                  <Scatter
                    name="Période antérieure"
                    data={olderPts}
                    fill="#c4b5fd"
                    fillOpacity={0.55}
                    isAnimationActive={false}
                  />
                )}
                {recentPts.length > 0 && (
                  <Scatter
                    name="30 derniers jours"
                    data={recentPts}
                    fill="#ebe0a8"
                    fillOpacity={0.85}
                    isAnimationActive={false}
                  />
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
