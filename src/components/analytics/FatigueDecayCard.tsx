"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import type { FatigueDecayBucket } from "@/lib/physiology/curves";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function FatigueDecayCard({
  buckets,
  sport,
}: {
  buckets: FatigueDecayBucket[];
  sport: "run" | "bike";
}) {
  if (buckets.length < 2) return null;

  const isRun = sport === "run";

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Profil de Durabilité sous fatigue ({isRun ? "par tranches de km" : "par kilojoules accumulés"})
        </CardTitle>
        <p className="text-[11px] text-muted-foreground">
          Tenue du rendement {isRun ? "EF (NGP/FC)" : "EF (W/bpm)"} au fil de l&apos;effort cumulé (100% = début de sortie)
        </p>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={buckets} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
              <XAxis dataKey="bucket" tick={{ fontSize: 10.5 }} />
              <YAxis yAxisId="ef" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
              <YAxis yAxisId="pct" orientation="right" tick={{ fontSize: 10 }} domain={[75, 108]} unit="%" />
              <Tooltip
                contentStyle={{
                  fontSize: 11.5,
                  borderRadius: 12,
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                yAxisId="ef"
                dataKey="avgEf"
                name={isRun ? "EF moyen (NGP/FC)" : "EF moyen (W/bpm)"}
                fill="#c4b5fd"
                fillOpacity={0.78}
                radius={[6, 6, 0, 0]}
                isAnimationActive={false}
              />
              <Line
                yAxisId="pct"
                type="monotone"
                dataKey="retentionPct"
                name="Maintien (%)"
                stroke="#ebe0a8"
                strokeWidth={2.4}
                dot={{ r: 3.5 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px] tabular-nums">
          {buckets.map((b) => (
            <span
              key={b.bucket}
              className="rounded-full border border-border/80 bg-secondary/45 px-2.5 py-0.5 text-muted-foreground"
            >
              <strong className="text-foreground">{b.bucket}</strong> · {b.retentionPct}% ({b.samples} pts)
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
