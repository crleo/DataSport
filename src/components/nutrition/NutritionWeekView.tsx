"use client";

import * as React from "react";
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
import type { DailyDejResult } from "@/lib/nutrition/dej-engine";
import type { RedsRadarReport } from "@/lib/nutrition/reds-radar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RedsRadarCard } from "./RedsRadarCard";

export function NutritionWeekView({
  weekElapsedDays,
  trend28d,
  redsRadar,
}: {
  weekElapsedDays: DailyDejResult[];
  trend28d: DailyDejResult[];
  redsRadar: RedsRadarReport;
}) {
  const [windowDays, setWindowDays] = React.useState<7 | 28>(7);

  const avgDej =
    weekElapsedDays.length > 0
      ? Math.round(
          weekElapsedDays.reduce((s, d) => s + d.dejKcal, 0) / weekElapsedDays.length
        )
      : 0;
  const loggedWeek = weekElapsedDays.filter((d) => d.intake.totalKcal > 0);
  const avgEi =
    loggedWeek.length > 0
      ? Math.round(
          loggedWeek.reduce((s, d) => s + d.intake.totalKcal, 0) / loggedWeek.length
        )
      : 0;
  const cumBalance = Math.round(
    loggedWeek.reduce((s, d) => s + d.balanceKcal, 0)
  );

  const chartData = (windowDays === 7 ? trend28d.slice(-7) : trend28d).map((d) => ({
    day: d.date.slice(5),
    DEJ: Math.round(d.dejKcal),
    Apports: Math.round(d.intake.totalKcal),
    Poids: d.weightKg,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-muted-foreground">
              DEJ moy. ({weekElapsedDays.length}j écoulés &le; aujourd&apos;hui)
            </p>
            <p className="text-xl font-bold">{avgDej} kcal</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-muted-foreground">
              Apports moy. ({loggedWeek.length}j saisis)
            </p>
            <p className="text-xl font-bold">{avgEi} kcal</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3.5">
            <p className="text-[11px] text-muted-foreground">Bilan cumulé (jours saisis)</p>
            <p
              className={`text-xl font-bold ${
                cumBalance < -1500
                  ? "text-rose-500"
                  : cumBalance > 1500
                    ? "text-amber-500"
                    : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {cumBalance >= 0 ? "+" : ""}
              {cumBalance} kcal
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle>DEJ vs Apports vs Poids</CardTitle>
          <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs">
            {([7, 28] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setWindowDays(n)}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  windowDays === n ? "bg-card shadow-xs" : "text-muted-foreground"
                }`}
              >
                {n}j
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="kcal" tick={{ fontSize: 10 }} />
                <YAxis
                  yAxisId="kg"
                  orientation="right"
                  domain={["dataMin - 2", "dataMax + 2"]}
                  tick={{ fontSize: 10 }}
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
                <Bar yAxisId="kcal" dataKey="Apports" fill="#c4b5fd" radius={[6, 6, 0, 0]} isAnimationActive animationDuration={600} />
                <Line yAxisId="kcal" type="monotone" dataKey="DEJ" stroke="#ebe0a8" strokeWidth={2.5} dot={false} isAnimationActive animationDuration={700} />
                <Line yAxisId="kg" type="monotone" dataKey="Poids" stroke="#80c4a8" strokeWidth={2} dot={{ r: 2.5 }} isAnimationActive animationDuration={750} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <RedsRadarCard report={redsRadar} />
    </div>
  );
}
