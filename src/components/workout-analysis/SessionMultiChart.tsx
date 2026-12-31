"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import { normalizeRunCadenceSpm } from "@/lib/physiology/biomechanics";
import { cn, formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MetricKey = "hr" | "pace" | "power" | "cadence" | "stride" | "vr" | "gct" | "elev";

const METRIC_META: Record<
  MetricKey,
  { label: string; color: string; unit: string; axis: "left" | "right" }
> = {
  hr: { label: "FC", color: "#df8492", unit: "bpm", axis: "left" },
  pace: { label: "Allure", color: "#c4b5fd", unit: "/km", axis: "right" },
  power: { label: "Puissance", color: "#80c4a8", unit: "W", axis: "right" },
  cadence: { label: "Cadence", color: "#ebe0a8", unit: "spm", axis: "left" },
  stride: { label: "Foulée", color: "#93c5fd", unit: "m", axis: "right" },
  vr: { label: "Ratio vert.", color: "#f5b971", unit: "%", axis: "right" },
  gct: { label: "GCT", color: "#a78bfa", unit: "ms", axis: "left" },
  elev: { label: "Altitude", color: "#71717a", unit: "m", axis: "right" },
};

export function SessionMultiChart({
  streams,
  sport,
  onHoverTimeSec,
}: {
  streams: WorkoutStreamsData | null;
  sport: SportType;
  onHoverTimeSec?: (tSec: number | null) => void;
}) {
  const available = React.useMemo<MetricKey[]>(() => {
    if (!streams || streams.t.length < 2) return [];
    const list: MetricKey[] = [];
    const has = (arr?: Array<number | null>) => Boolean(arr?.some((v) => typeof v === "number" && v > 0));
    if (has(streams.hr)) list.push("hr");
    if (sport === "run" && has(streams.pace)) list.push("pace");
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
    if (sport === "run" && available.includes("stride")) defaults.push("stride");
    else if (available.includes("cadence")) defaults.push("cadence");
    return defaults.slice(0, 3);
  });

  function toggleMetric(key: MetricKey) {
    setSelected((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return prev.length >= 3 ? [...prev.slice(1), key] : [...prev, key];
    });
  }

  const data = React.useMemo(() => {
    if (!streams || streams.t.length < 2) return [];
    const stride = Math.max(1, Math.floor(streams.t.length / 220));
    const rows = [];
    for (let i = 0; i < streams.t.length; i += stride) {
      const rawCad = streams.cadence?.[i];
      const cad = sport === "run" ? normalizeRunCadenceSpm(rawCad) : rawCad ?? null;
      const rawPace = streams.pace?.[i];
      rows.push({
        tSec: streams.t[i],
        min: Math.round((streams.t[i] / 60) * 10) / 10,
        hr: streams.hr?.[i] ?? null,
        pace: rawPace != null && rawPace >= 150 && rawPace <= 660 ? Math.round(rawPace) : null,
        power: streams.power?.[i] ?? null,
        cadence: cad,
        stride: streams.strideLengthM?.[i] ?? null,
        vr: streams.verticalRatioPct?.[i] ?? null,
        gct: streams.gctMs?.[i] ?? null,
        elev: streams.elev?.[i] ?? null,
      });
    }
    return rows;
  }, [streams, sport]);

  if (available.length === 0 || data.length < 2) {
    return (
      <Card>
        <CardContent className="p-4 text-xs text-muted-foreground">
          Aucune série temporelle disponible pour cette séance. Importe le fichier .fit pour visualiser les courbes synchronisées.
        </CardContent>
      </Card>
    );
  }

  const leftMetrics = selected.filter((k) => METRIC_META[k].axis === "left");
  const rightMetrics = selected.filter((k) => METRIC_META[k].axis === "right");
  const invertRight = rightMetrics.length === 1 && rightMetrics[0] === "pace";

  return (
    <Card>
      <CardHeader className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Courbes synchronisées (max 3 métriques)</CardTitle>
          <span className="text-[11px] text-muted-foreground">
            {streams?.t.length ?? 0} points mesurés
          </span>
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
                  active
                    ? "border-foreground/25 bg-secondary text-foreground"
                    : "border-border/70 bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? meta.color : "var(--muted-foreground)" }}
                />
                {meta.label}
              </button>
            );
          })}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 6, right: 6, left: -14, bottom: 0 }}
              onMouseMove={(state) => {
                if (!onHoverTimeSec) return;
                const idx = typeof state?.activeTooltipIndex === "number" ? state.activeTooltipIndex : -1;
                const pt = idx >= 0 ? data[idx] : null;
                onHoverTimeSec(pt ? pt.tSec : null);
              }}
              onMouseLeave={() => onHoverTimeSec?.(null)}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
              <XAxis dataKey="min" tick={{ fontSize: 10 }} unit="m" />
              {leftMetrics.length > 0 && (
                <YAxis yAxisId="left" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
              )}
              {rightMetrics.length > 0 && (
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  reversed={invertRight}
                  tick={{ fontSize: 10 }}
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) => (invertRight ? formatPace(v).replace(" /km", "") : String(v))}
                />
              )}
              <Tooltip
                contentStyle={{
                  fontSize: 11.5,
                  borderRadius: 12,
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
                labelFormatter={(l) => `${l} min`}
                formatter={(val, name) => {
                  if (typeof val !== "number") return ["—", String(name)];
                  if (name === "Allure") return [formatPace(val), "Allure"];
                  if (name === "Foulée") return [`${val.toFixed(2)} m`, "Foulée"];
                  if (name === "Ratio vert.") return [`${val.toFixed(1)} %`, "Ratio vert."];
                  return [val, String(name)];
                }}
              />
              {selected.map((key) => {
                const meta = METRIC_META[key];
                if (key === "elev") {
                  return (
                    <Area
                      key={key}
                      yAxisId={meta.axis}
                      type="monotone"
                      dataKey={key}
                      name={meta.label}
                      stroke={meta.color}
                      fill={meta.color}
                      fillOpacity={0.14}
                      strokeWidth={1.5}
                      dot={false}
                      isAnimationActive={false}
                    />
                  );
                }
                return (
                  <Line
                    key={key}
                    yAxisId={meta.axis}
                    type="monotone"
                    dataKey={key}
                    name={meta.label}
                    stroke={meta.color}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                );
              })}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
