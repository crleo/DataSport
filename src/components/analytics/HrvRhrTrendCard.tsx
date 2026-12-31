"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import type { RecoveryDayPoint } from "@/lib/physiology/recovery";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function HrvRhrTrendCard({ series }: { series: RecoveryDayPoint[] }) {
  const hasData = series.some((d) => d.hrvMs != null || d.restingHr != null);
  const data = series.map((d) => ({
    date: d.date.slice(5),
    HRV: d.hrvMs,
    "Bande HRV":
      d.hrvBandLow != null && d.hrvBandHigh != null
        ? [d.hrvBandLow, d.hrvBandHigh]
        : null,
    "Baseline 28j": d.hrvBaseMean,
    "FC repos": d.restingHr,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>HRV (bande normale 28j ± 1σ) &amp; FC de repos</CardTitle>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            Renseigne ta HRV et ta FC repos dans le Check-in matinal pour suivre ta tendance autonome.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="hrv" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                <YAxis
                  yAxisId="rhr"
                  orientation="right"
                  tick={{ fontSize: 10 }}
                  domain={["auto", "auto"]}
                />
                <Tooltip
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  yAxisId="hrv"
                  type="monotone"
                  dataKey="Bande HRV"
                  stroke="none"
                  fill="#c4b5fd"
                  fillOpacity={0.16}
                  connectNulls
                />
                <Line
                  yAxisId="hrv"
                  type="monotone"
                  dataKey="Baseline 28j"
                  stroke="#c4b5fd"
                  strokeDasharray="4 4"
                  strokeWidth={1.2}
                  dot={false}
                  connectNulls
                />
                <Line
                  yAxisId="hrv"
                  type="monotone"
                  dataKey="HRV"
                  stroke="#80c4a8"
                  strokeWidth={2}
                  dot={{ r: 2 }}
                  connectNulls
                />
                <Line
                  yAxisId="rhr"
                  type="monotone"
                  dataKey="FC repos"
                  stroke="#df8492"
                  strokeWidth={1.8}
                  dot={{ r: 2 }}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
