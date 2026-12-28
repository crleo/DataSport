"use client";

import Link from "next/link";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { ChevronRight } from "lucide-react";
import type { BikeLabPoint } from "@/lib/physiology/labs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function avgOf(arr: Array<number | null>): number | null {
  const valid = arr.filter((v): v is number => v != null && Number.isFinite(v));
  return valid.length > 0 ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}

export function BikeLabPanel({ points }: { points: BikeLabPoint[] }) {
  if (points.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-xs text-muted-foreground">
          Aucune sortie vélo réalisée sur la période sélectionnée.
        </CardContent>
      </Card>
    );
  }

  const avgEf = avgOf(points.map((p) => p.efWPerBpm));
  const avgWkg = avgOf(points.map((p) => p.wPerKg));
  const avgDur = avgOf(points.map((p) => p.durabilityScore));
  const avgCad = avgOf(points.map((p) => p.cadenceRpm));
  const avgVi = avgOf(points.map((p) => p.vi));
  const avgLr = avgOf(points.map((p) => p.lrBalancePct));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="matte-card rounded-2xl border border-border/90 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Efficience (EF moy.)
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {avgEf != null ? `${avgEf.toFixed(2)}` : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">W / bpm (NP)</p>
        </div>

        <div className="matte-card rounded-2xl border border-border/90 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Puissance relative
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {avgWkg != null ? `${avgWkg.toFixed(2)} W/kg` : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {avgVi != null ? `VI moy. ${avgVi.toFixed(2)}` : "Puissance normalisée"}
          </p>
        </div>

        <div className="matte-card rounded-2xl border border-border/90 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Durabilité Vélo
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {avgDur != null ? `${Math.round(avgDur)}/100` : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {points.filter((p) => p.isLong).length} sortie(s) longue(s) &ge;90m
          </p>
        </div>

        <div className="matte-card rounded-2xl border border-border/90 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Pédalage
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {avgCad != null ? `${Math.round(avgCad)} rpm` : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {avgLr != null ? `Équilibre G ${avgLr.toFixed(1)}%` : "Cadence moyenne"}
          </p>
        </div>
      </div>

      {/* Chart 1: Cycling Efficiency */}
      <Card>
        <CardHeader>
          <CardTitle>Efficience vélo — EF (W/bpm) &amp; W/kg</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="ef" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                <YAxis yAxisId="wkg" orientation="right" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                <Tooltip contentStyle={{ fontSize: 11.5, borderRadius: 12, backgroundColor: "var(--card)", borderColor: "var(--border)" }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line yAxisId="ef" type="monotone" dataKey="efWPerBpm" name="EF (W/bpm)" stroke="#c4b5fd" strokeWidth={2.2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
                <Line yAxisId="wkg" type="monotone" dataKey="wPerKg" name="W/kg (NP)" stroke="#ebe0a8" strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Durabilité &amp; Découplage (Pw:Hr)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={points} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="score" domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="pct" orientation="right" tick={{ fontSize: 10 }} unit="%" />
                  <Tooltip contentStyle={{ fontSize: 11.5, borderRadius: 12, backgroundColor: "var(--card)", borderColor: "var(--border)" }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="score" dataKey="durabilityScore" name="Durabilité /100" fill="#80c4a8" fillOpacity={0.75} radius={[5, 5, 0, 0]} isAnimationActive={false} />
                  <Line yAxisId="pct" type="monotone" dataKey="decouplingPct" name="Découplage %" stroke="#df8492" strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cadence &amp; Indice de variabilité (VI)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={points} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="cad" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                  <YAxis yAxisId="vi" orientation="right" tick={{ fontSize: 10 }} domain={[0.95, 1.35]} />
                  <Tooltip contentStyle={{ fontSize: 11.5, borderRadius: 12, backgroundColor: "var(--card)", borderColor: "var(--border)" }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line yAxisId="cad" type="monotone" dataKey="cadenceRpm" name="Cadence (rpm)" stroke="#ebe0a8" strokeWidth={2.2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
                  <Line yAxisId="vi" type="monotone" dataKey="vi" name="VI (NP/Avg)" stroke="#c4b5fd" strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dernières sorties vélo analysées ({points.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border/60 text-xs">
          {points.slice(-8).reverse().map((p) => (
            <Link key={p.id} href={`/workouts/${p.id}`} className="flex items-center justify-between gap-2 py-2.5 hover:bg-secondary/35 -mx-2 px-2 rounded-xl transition-colors">
              <div className="min-w-0">
                <p className="font-semibold truncate">{p.title}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {p.date} · {p.distanceKm} km · {p.npW ? `${p.npW}W NP` : p.avgPowerW ? `${p.avgPowerW}W` : "—"}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0 tabular-nums text-[11px]">
                {p.efWPerBpm != null && <span className="font-bold text-[#6d5ca6] dark:text-[#c4b5fd]">{p.efWPerBpm.toFixed(2)} W/bpm</span>}
                {p.durabilityScore != null && <span className="font-bold text-[#2e7d5f] dark:text-[#80c4a8]">{p.durabilityScore}/100</span>}
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
