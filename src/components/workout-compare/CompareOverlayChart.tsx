"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import {
  buildOverlaySeries,
  type CompareAxis,
  type CompareMetric,
} from "@/lib/physiology/workout-compare";
import { formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const METRIC_LABELS: Record<CompareMetric, string> = {
  hr: "FC (bpm)",
  pace: "Allure (/km)",
  power: "Puissance (W)",
  elev: "Altitude (m)",
};

export function CompareOverlayChart({
  sport,
  labelA,
  labelB,
  streamsA,
  streamsB,
}: {
  sport: SportType;
  labelA: string;
  labelB: string;
  streamsA: WorkoutStreamsData | null;
  streamsB: WorkoutStreamsData | null;
}) {
  const [axis, setAxis] = React.useState<CompareAxis>("distance");
  const available = React.useMemo<CompareMetric[]>(() => {
    const has = (fn: (s: WorkoutStreamsData) => Array<number | null> | undefined) =>
      Boolean(
        (streamsA && fn(streamsA)?.some((v) => typeof v === "number")) ||
          (streamsB && fn(streamsB)?.some((v) => typeof v === "number"))
      );
    const list: CompareMetric[] = [];
    if (sport === "run" && has((s) => s.pace)) list.push("pace");
    if (has((s) => s.power)) list.push("power");
    if (has((s) => s.hr)) list.push("hr");
    if (has((s) => s.elev)) list.push("elev");
    return list;
  }, [streamsA, streamsB, sport]);

  const [metric, setMetric] = React.useState<CompareMetric>(
    () => available[0] ?? "hr"
  );

  const data = React.useMemo(
    () => buildOverlaySeries({ streamsA, streamsB, axis, metric }),
    [streamsA, streamsB, axis, metric]
  );

  const isPace = metric === "pace";

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>Superposition des courbes (A vs B)</CardTitle>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border border-border p-0.5 text-[11px]">
            {(["distance", "time"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setAxis(k)}
                className={`rounded-md px-2 py-0.5 cursor-pointer ${
                  axis === k ? "bg-secondary font-semibold" : "text-muted-foreground"
                }`}
              >
                {k === "distance" ? "Distance (km)" : "Temps (min)"}
              </button>
            ))}
          </div>
          <div className="inline-flex rounded-lg border border-border p-0.5 text-[11px]">
            {available.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMetric(m)}
                className={`rounded-md px-2 py-0.5 cursor-pointer ${
                  metric === m ? "bg-secondary font-semibold" : "text-muted-foreground"
                }`}
              >
                {METRIC_LABELS[m].split(" ")[0]}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {data.length < 2 ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            Aucune série temporelle exploitable sur ces séances pour cette métrique.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 6, right: 10, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                <XAxis
                  dataKey="x"
                  tick={{ fontSize: 10 }}
                  unit={axis === "distance" ? " km" : "m"}
                />
                <YAxis
                  tick={{ fontSize: 10 }}
                  reversed={isPace}
                  domain={["auto", "auto"]}
                  tickFormatter={(v: number) =>
                    isPace ? formatPace(v).replace(" /km", "") : String(Math.round(v))
                  }
                />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 10,
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                  }}
                  labelFormatter={(v) =>
                    axis === "distance" ? `${v} km` : `${v} min`
                  }
                  formatter={(val, name) => {
                    if (typeof val !== "number") return ["—", String(name)];
                    return [isPace ? formatPace(val) : Math.round(val), String(name)];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="a"
                  name={`A · ${labelA}`}
                  stroke="#c4b5fd"
                  strokeWidth={2.2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="b"
                  name={`B · ${labelB}`}
                  stroke="#80c4a8"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
