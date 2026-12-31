"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Cell,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import type { RecoveryDayPoint } from "@/lib/physiology/recovery";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function sleepBarColor(quality: number | null): string {
  if (quality == null) return "#80c4a8";
  if (quality >= 4) return "#80c4a8";
  if (quality === 3) return "#ebe0a8";
  return "#df8492";
}

export function SleepWeightTrendCard({ series }: { series: RecoveryDayPoint[] }) {
  const hasData = series.some((d) => d.sleepHours != null || d.weightKg != null);
  const data = series.map((d) => ({
    date: d.date.slice(5),
    Sommeil: d.sleepHours,
    sleepQuality: d.sleepQuality,
    "Poids brut": d.weightKg,
    "Poids lissé 7j": d.weightMa7,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sommeil (durée &amp; qualité) &amp; Poids lissé 7j</CardTitle>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            Aucune donnée sommeil ou poids sur la période sélectionnée.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="sleep" tick={{ fontSize: 10 }} domain={[0, 11]} />
                <YAxis
                  yAxisId="weight"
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
                <Bar yAxisId="sleep" dataKey="Sommeil" radius={[4, 4, 0, 0]} maxBarSize={14}>
                  {data.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={sleepBarColor(entry.sleepQuality)}
                      fillOpacity={0.72}
                    />
                  ))}
                </Bar>
                <Line
                  yAxisId="weight"
                  type="monotone"
                  dataKey="Poids brut"
                  stroke="#c4b5fd"
                  strokeWidth={1}
                  strokeOpacity={0.45}
                  dot={{ r: 2 }}
                  connectNulls
                />
                <Line
                  yAxisId="weight"
                  type="monotone"
                  dataKey="Poids lissé 7j"
                  stroke="#ebe0a8"
                  strokeWidth={2.2}
                  dot={false}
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
