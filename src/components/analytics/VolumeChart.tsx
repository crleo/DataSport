"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import type { WeeklyVolumeBucket } from "@/lib/physiology/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MetricKey = "hours" | "km" | "elev" | "tss";

export function VolumeChart({ buckets }: { buckets: WeeklyVolumeBucket[] }) {
  const router = useRouter();
  const [metric, setMetric] = React.useState<MetricKey>("hours");

  const data = buckets.map((b) => ({
    weekStart: b.weekStart,
    label: b.label,
    Course: b.hours.run,
    Vélo: b.hours.bike,
    Natation: b.hours.swim,
    Muscu: b.hours.strength,
    Autre: Number((b.hours.mobility + b.hours.other).toFixed(2)),
    km: b.totalKm,
    elev: b.totalElevationM,
    tss: b.totalTss,
  }));

  function handleBarClick(entry: { weekStart?: string }) {
    if (entry?.weekStart) router.push(`/?week=${entry.weekStart}`);
  }

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>Volume hebdomadaire</CardTitle>
        <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs">
          {(
            [
              ["hours", "Heures"],
              ["km", "Km"],
              ["elev", "D+"],
              ["tss", "TSS"],
            ] as const
          ).map(([k, txt]) => (
            <button
              key={k}
              type="button"
              onClick={() => setMetric(k)}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                metric === k ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              {txt}
            </button>
          ))}
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  fontSize: 12,
                  borderRadius: 8,
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
              />
              {metric === "hours" ? (
                <>
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Course" stackId="a" fill="#c4b5fd" isAnimationActive={false} onClick={(d) => handleBarClick(d.payload)} />
                  <Bar dataKey="Vélo" stackId="a" fill="#6fb89c" isAnimationActive={false} onClick={(d) => handleBarClick(d.payload)} />
                  <Bar dataKey="Natation" stackId="a" fill="#8fa8bc" isAnimationActive={false} onClick={(d) => handleBarClick(d.payload)} />
                  <Bar dataKey="Muscu" stackId="a" fill="#e2cc8c" isAnimationActive={false} onClick={(d) => handleBarClick(d.payload)} />
                  <Bar dataKey="Autre" stackId="a" fill="#cda1da" radius={[4, 4, 0, 0]} isAnimationActive={false} onClick={(d) => handleBarClick(d.payload)} />
                </>
              ) : (
                <Bar
                  dataKey={metric}
                  name={metric === "km" ? "Kilomètres" : metric === "elev" ? "D+ (m)" : "TSS"}
                  fill="#c4b5fd"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                  onClick={(d) => handleBarClick(d.payload)}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
