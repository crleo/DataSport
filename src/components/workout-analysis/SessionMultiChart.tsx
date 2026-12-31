"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceArea,
} from "recharts";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import {
  buildHighResChartSeries,
  type SmoothingWindowSec,
} from "@/lib/physiology/chart-series";
import { cn, formatPace } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SessionZoomSummaryBar } from "./SessionZoomSummaryBar";

type MetricKey = "hr" | "pace" | "gap" | "power" | "cadence" | "stride" | "vr" | "gct" | "elev";

const METRIC_META: Record<MetricKey, { label: string; color: string; axis: "left" | "right" }> = {
  hr: { label: "FC", color: "#df8492", axis: "left" },
  pace: { label: "Allure", color: "#c4b5fd", axis: "right" },
  gap: { label: "GAP", color: "#5eead4", axis: "right" },
  power: { label: "Puissance", color: "#80c4a8", axis: "right" },
  cadence: { label: "Cadence", color: "#ebe0a8", axis: "left" },
  stride: { label: "Foulée", color: "#93c5fd", axis: "right" },
  vr: { label: "Ratio vert.", color: "#f5b971", axis: "right" },
  gct: { label: "GCT", color: "#a78bfa", axis: "left" },
  elev: { label: "Altitude", color: "#71717a", axis: "right" },
};

const SMOOTH_OPTIONS: Array<{ val: SmoothingWindowSec; label: string }> = [
  { val: 1, label: "Brut" },
  { val: 5, label: "5s" },
  { val: 15, label: "15s" },
  { val: 30, label: "30s" },
];

export function SessionMultiChart({
  streams,
  sport,
  zoomRange = null,
  zoomLabel = null,
  onChangeZoom,
  onHoverTimeSec,
}: {
  streams: WorkoutStreamsData | null;
  sport: SportType;
  zoomRange?: { startSec: number; endSec: number } | null;
  zoomLabel?: string | null;
  onChangeZoom?: (range: { startSec: number; endSec: number } | null) => void;
  onHoverTimeSec?: (tSec: number | null) => void;
}) {
  const [smoothing, setSmoothing] = React.useState<SmoothingWindowSec>(5);
  const [dragStartMin, setDragStartMin] = React.useState<number | null>(null);
  const [dragEndMin, setDragEndMin] = React.useState<number | null>(null);

  const available = React.useMemo<MetricKey[]>(() => {
    if (!streams || streams.t.length < 2) return [];
    const list: MetricKey[] = [];
    const has = (arr?: Array<number | null>) => Boolean(arr?.some((v) => typeof v === "number" && v > 0));
    if (has(streams.hr)) list.push("hr");
    if (sport === "run" && has(streams.pace)) list.push("pace");
    if (sport === "run" && has(streams.speed) && has(streams.elev)) list.push("gap");
    if (has(streams.power)) list.push("power");
    if (has(streams.cadence)) list.push("cadence");
    if (sport === "run" && has(streams.strideLengthM)) list.push("stride");
    if (sport === "run" && has(streams.verticalRatioPct)) list.push("vr");
    if (sport === "run" && has(streams.gctMs)) list.push("gct");
    if (has(streams.elev)) list.push("elev");
    return list;
  }, [streams, sport]);

  const [selected, setSelected] = React.useState<MetricKey[]>(() => {
    const defaults: MetricKey[] = [];
    if (available.includes("hr")) defaults.push("hr");
    if (sport === "run" && available.includes("pace")) defaults.push("pace");
    else if (sport === "bike" && available.includes("power")) defaults.push("power");
    if (sport === "run" && available.includes("gap")) defaults.push("gap");
    else if (available.includes("cadence")) defaults.push("cadence");
    return defaults.slice(0, 3);
  });

  const { points: data, selectionSummary, isNative1s } = React.useMemo(
    () => buildHighResChartSeries({ streams, sport, smoothingSec: smoothing, zoomRange, maxPoints: 900 }),
    [streams, sport, smoothing, zoomRange]
  );

  function toggleMetric(key: MetricKey) {
    setSelected((prev) => {
      if (prev.includes(key)) return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      return prev.length >= 3 ? [...prev.slice(1), key] : [...prev, key];
    });
  }

  if (available.length === 0 || data.length < 2) {
    return (
      <Card>
        <CardContent className="p-4 text-xs text-muted-foreground">
          Aucune série temporelle disponible pour cette séance. Importe le fichier .fit ou synchronise Strava.
        </CardContent>
      </Card>
    );
  }

  const leftMetrics = selected.filter((k) => METRIC_META[k].axis === "left");
  const rightMetrics = selected.filter((k) => METRIC_META[k].axis === "right");
  const invertRight = rightMetrics.length > 0 && rightMetrics.every((k) => k === "pace" || k === "gap");

  function finishDrag() {
    if (dragStartMin != null && dragEndMin != null && onChangeZoom) {
      const lo = Math.min(dragStartMin, dragEndMin);
      const hi = Math.max(dragStartMin, dragEndMin);
      if (hi - lo >= 0.25) onChangeZoom({ startSec: Math.round(lo * 60), endSec: Math.round(hi * 60) });
    }
    setDragStartMin(null);
    setDragEndMin(null);
  }

  return (
    <Card>
      <CardHeader className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <CardTitle>Courbes haute résolution (max 3 métriques)</CardTitle>
            <p className="text-[11px] text-muted-foreground">
              {data.length} pts affichés ({isNative1s ? "100 % natif 1s" : `moyennés sur ${streams?.t.length ?? 0} pts`}) · Glisse pour zoomer
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-border p-0.5 text-[10.5px]">
              {SMOOTH_OPTIONS.map((o) => (
                <button
                  key={o.val}
                  type="button"
                  onClick={() => setSmoothing(o.val)}
                  className={`rounded-md px-2 py-0.5 cursor-pointer ${
                    smoothing === o.val ? "bg-secondary font-semibold text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            {zoomRange && onChangeZoom && (
              <Button type="button" variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => onChangeZoom(null)}>
                <RotateCcw className="h-3 w-3" />
                Reset zoom
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {available.map((key) => {
            const meta = METRIC_META[key];
            const active = selected.includes(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleMetric(key)}
                className={cn(
                  "tactile inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer",
                  active ? "border-foreground/25 bg-secondary text-foreground" : "border-border/70 bg-card text-muted-foreground"
                )}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: active ? meta.color : "var(--muted-foreground)" }} />
                {meta.label}
              </button>
            );
          })}
        </div>

        {selectionSummary && (
          <SessionZoomSummaryBar summary={selectionSummary} label={zoomLabel} sport={sport} />
        )}
      </CardHeader>

      <CardContent>
        <div className="h-72 w-full select-none">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 6, right: 6, left: -14, bottom: 0 }}
              onMouseDown={(s) => {
                const idx = typeof s?.activeTooltipIndex === "number" ? s.activeTooltipIndex : -1;
                if (idx >= 0 && data[idx]) setDragStartMin(data[idx].min);
              }}
              onMouseMove={(s) => {
                const idx = typeof s?.activeTooltipIndex === "number" ? s.activeTooltipIndex : -1;
                const pt = idx >= 0 ? data[idx] : null;
                if (onHoverTimeSec) onHoverTimeSec(pt ? pt.tSec : null);
                if (dragStartMin != null && pt) setDragEndMin(pt.min);
              }}
              onMouseUp={finishDrag}
              onMouseLeave={() => {
                onHoverTimeSec?.(null);
                if (dragStartMin != null) finishDrag();
              }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
              <XAxis dataKey="min" type="number" domain={["dataMin", "dataMax"]} tick={{ fontSize: 10 }} unit="m" />
              {leftMetrics.length > 0 && <YAxis yAxisId="left" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />}
              {rightMetrics.length > 0 && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  reversed={invertRight}
                  tick={{ fontSize: 10 }}
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) => (invertRight ? formatPace(v).replace(" /km", "") : String(Math.round(v)))}
                />
              )}
              <Tooltip
                contentStyle={{ fontSize: 11.5, borderRadius: 12, backgroundColor: "var(--card)", borderColor: "var(--border)" }}
                labelFormatter={(l) => `${Number(l).toFixed(2)} min`}
                formatter={(val, name) => {
                  if (typeof val !== "number") return ["—", String(name)];
                  if (name === "Allure" || name === "GAP") return [formatPace(val), String(name)];
                  if (name === "Foulée") return [`${val.toFixed(2)} m`, "Foulée"];
                  if (name === "Ratio vert.") return [`${val.toFixed(1)} %`, "Ratio vert."];
                  return [val, String(name)];
                }}
              />
              {selected.map((key) => {
                const meta = METRIC_META[key];
                return key === "elev" ? (
                  <Area key={key} yAxisId={meta.axis} type="monotone" dataKey={key} name={meta.label} stroke={meta.color} fill={meta.color} fillOpacity={0.14} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                ) : (
                  <Line key={key} yAxisId={meta.axis} type="monotone" dataKey={key} name={meta.label} stroke={meta.color} strokeWidth={1.8} dot={false} connectNulls isAnimationActive={false} />
                );
              })}
              {dragStartMin != null && dragEndMin != null && (
                <ReferenceArea yAxisId={leftMetrics.length > 0 ? "left" : "right"} x1={Math.min(dragStartMin, dragEndMin)} x2={Math.max(dragStartMin, dragEndMin)} fill="#c4b5fd" fillOpacity={0.22} />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
