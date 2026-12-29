"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { WeeklyPlanMetric } from "@/lib/training/plan-types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function PlanChartsPanel({
  metrics,
  compact = false,
}: {
  metrics: WeeklyPlanMetric[];
  compact?: boolean;
}) {
  if (!metrics || metrics.length === 0) return null;

  const data = metrics.map((m, i) => ({
    week: `S${i + 1}`,
    runH: Math.round((m.bySportMin.run / 60) * 10) / 10,
    bikeH: Math.round((m.bySportMin.bike / 60) * 10) / 10,
    swimH: Math.round((m.bySportMin.swim / 60) * 10) / 10,
    strengthH: Math.round(((m.bySportMin.strength + m.bySportMin.other) / 60) * 10) / 10,
    tss: m.totalTss,
    ctl: m.projectedCtl,
    atl: m.projectedAtl,
    z1: m.zonePct.z1,
    z2: m.zonePct.z2,
    z3: m.zonePct.z3,
  }));

  const avgZ1 = Math.round(
    metrics.reduce((acc, m) => acc + m.zonePct.z1, 0) / metrics.length
  );
  const avgZ2 = Math.round(
    metrics.reduce((acc, m) => acc + m.zonePct.z2, 0) / metrics.length
  );
  const avgZ3 = Math.max(0, 100 - avgZ1 - avgZ2);
  const totalHours = Math.round(
    metrics.reduce((acc, m) => acc + m.totalHours, 0) * 10
  ) / 10;
  const chartH = compact ? 185 : 215;

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <Card>
        <CardHeader className="pb-1.5">
          <CardTitle className="flex items-center justify-between text-xs">
            <span>Volume hebdo par sport (h)</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              Total {totalHours} h
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div style={{ width: "100%", height: chartH }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} unit="h" />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="runH" name="Course" stackId="a" fill="#10b981" />
                <Bar dataKey="bikeH" name="Vélo" stackId="a" fill="#0ea5e9" />
                <Bar dataKey="swimH" name="Natation" stackId="a" fill="#06b6d4" />
                <Bar dataKey="strengthH" name="Renfo" stackId="a" fill="#a78bfa" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-1.5">
          <CardTitle className="flex items-center justify-between text-xs">
            <span>Charge (TSS) &amp; CTL / ATL</span>
            <span className="font-mono text-[11px] text-muted-foreground">
              Pic CTL {Math.max(...metrics.map((m) => m.projectedCtl))}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div style={{ width: "100%", height: chartH }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="tss" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="ctl" orientation="right" tick={{ fontSize: 10 }} hide />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar yAxisId="tss" dataKey="tss" name="TSS/sem" fill="#94a3b8" opacity={0.55} />
                <Line yAxisId="ctl" type="monotone" dataKey="ctl" name="CTL" stroke="#3b82f6" strokeWidth={2} dot={false} />
                <Line yAxisId="ctl" type="monotone" dataKey="atl" name="ATL" stroke="#f97316" strokeWidth={1.6} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-1.5">
          <CardTitle className="flex items-center justify-between text-xs">
            <span>Répartition des zones (%)</span>
            <span className="font-mono text-[10px] text-muted-foreground">
              {avgZ1}/{avgZ2}/{avgZ3}%
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div style={{ width: "100%", height: chartH }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 6, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} unit="%" />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="z1" name="Z1 Facile" stackId="z" fill="#22c55e" />
                <Bar dataKey="z2" name="Z2 Seuil" stackId="z" fill="#f59e0b" />
                <Bar dataKey="z3" name="Z3 VMA" stackId="z" fill="#f43f5e" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
