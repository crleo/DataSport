"use client";

import * as React from "react";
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
import type { RunLabPoint } from "@/lib/physiology/labs";
import type { ZoneKey } from "@/lib/schemas/workout";
import { cn, formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function avgOf(arr: Array<number | null>): number | null {
  const valid = arr.filter((v): v is number => v != null && Number.isFinite(v));
  return valid.length > 0 ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
}

export function RunLabPanel({ points }: { points: RunLabPoint[] }) {
  const [zoneFilter, setZoneFilter] = React.useState<"ALL" | ZoneKey>("ALL");
  const [bioView, setBioView] = React.useState<"stride" | "dynamics">("stride");

  const filtered = React.useMemo(
    () => (zoneFilter === "ALL" ? points : points.filter((p) => p.zone === zoneFilter)),
    [points, zoneFilter]
  );

  const avgEf = avgOf(filtered.map((p) => p.ef));
  const avgBeats = avgOf(filtered.map((p) => p.beatsPerKm));
  const avgDur = avgOf(filtered.map((p) => p.durabilityScore));
  const avgStride = avgOf(filtered.map((p) => p.strideLengthM));
  const avgCad = avgOf(filtered.map((p) => p.cadenceSpm));
  const avgVr = avgOf(filtered.map((p) => p.verticalRatioPct));
  const avgGct = avgOf(filtered.map((p) => p.gctMs));
  const hasDynamics = filtered.some((p) => p.verticalRatioPct != null || p.gctMs != null);

  if (points.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-xs text-muted-foreground">
          Aucune sortie course à pied réalisée sur la période sélectionnée.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Zone filter pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Filtre par zone dominante pour comparer l&apos;économie à intensité homogène
        </p>
        <div className="inline-flex rounded-xl border border-border bg-secondary/60 p-0.5 text-xs">
          {(["ALL", "Z1", "Z2", "Z3"] as const).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoneFilter(z)}
              className={cn(
                "rounded-lg px-2.5 py-1 font-semibold cursor-pointer transition-colors",
                zoneFilter === z ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              )}
            >
              {z === "ALL" ? "Toutes" : z}
            </button>
          ))}
        </div>
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="matte-card rounded-2xl border border-border/90 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Économie (EF moy.)
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {avgEf != null ? avgEf.toFixed(2) : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {avgBeats != null ? `${Math.round(avgBeats)} batt./km` : "(m/min)/bpm"}
          </p>
        </div>

        <div className="matte-card rounded-2xl border border-border/90 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Durabilité Course
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {avgDur != null ? `${Math.round(avgDur)}/100` : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {filtered.filter((p) => p.isLong).length} sortie(s) longue(s)
          </p>
        </div>

        <div className="matte-card rounded-2xl border border-border/90 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Foulée &amp; Cadence
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {avgStride != null ? `${avgStride.toFixed(2)} m` : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {avgCad != null ? `${Math.round(avgCad)} spm moy.` : "Cadence non dispo"}
          </p>
        </div>

        <div className="matte-card rounded-2xl border border-border/90 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Ratio Vert. / GCT
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5">
            {avgVr != null ? `${avgVr.toFixed(1)} %` : "—"}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {avgGct != null ? `GCT ${Math.round(avgGct)} ms` : "Via capteur .fit"}
          </p>
        </div>
      </div>

      {/* Chart 1: Running Economy */}
      <Card>
        <CardHeader>
          <CardTitle>Économie de course — EF (NGP/FC) &amp; Coût cardiaque</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={filtered} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="ef" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                <YAxis yAxisId="bpk" orientation="right" reversed tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                <Tooltip contentStyle={{ fontSize: 11.5, borderRadius: 12, backgroundColor: "var(--card)", borderColor: "var(--border)" }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line yAxisId="ef" type="monotone" dataKey="ef" name="EF (m/min/bpm)" stroke="#c4b5fd" strokeWidth={2.2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
                <Line yAxisId="bpk" type="monotone" dataKey="beatsPerKm" name="Batt./km (inversé)" stroke="#ebe0a8" strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 2 & 3 side-by-side */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Durabilité &amp; Découplage (Pa:Hr)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={filtered} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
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
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>Biomécanique de la foulée</CardTitle>
            {hasDynamics && (
              <div className="inline-flex rounded-lg bg-secondary p-0.5 text-[10.5px]">
                <button type="button" onClick={() => setBioView("stride")} className={cn("px-2 py-0.5 rounded-md font-semibold cursor-pointer", bioView === "stride" ? "bg-card text-foreground" : "text-muted-foreground")}>
                  Foulée / Cad.
                </button>
                <button type="button" onClick={() => setBioView("dynamics")} className={cn("px-2 py-0.5 rounded-md font-semibold cursor-pointer", bioView === "dynamics" ? "bg-card text-foreground" : "text-muted-foreground")}>
                  RV / GCT
                </button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={filtered} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                  <Tooltip contentStyle={{ fontSize: 11.5, borderRadius: 12, backgroundColor: "var(--card)", borderColor: "var(--border)" }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {bioView === "stride" ? (
                    <>
                      <Line yAxisId="left" type="monotone" dataKey="strideLengthM" name="Foulée (m)" stroke="#c4b5fd" strokeWidth={2.2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
                      <Line yAxisId="right" type="monotone" dataKey="cadenceSpm" name="Cadence (spm)" stroke="#ebe0a8" strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
                    </>
                  ) : (
                    <>
                      <Line yAxisId="left" type="monotone" dataKey="verticalRatioPct" name="Ratio vertical (%)" stroke="#ebe0a8" strokeWidth={2.2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
                      <Line yAxisId="right" type="monotone" dataKey="gctMs" name="GCT (ms)" stroke="#c4b5fd" strokeWidth={2} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
                    </>
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent analyzed runs list */}
      <Card>
        <CardHeader>
          <CardTitle>Dernières séances analysées ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border/60 text-xs">
          {filtered.slice(-8).reverse().map((p) => (
            <Link key={p.id} href={`/workouts/${p.id}`} className="flex items-center justify-between gap-2 py-2.5 hover:bg-secondary/35 -mx-2 px-2 rounded-xl transition-colors">
              <div className="min-w-0">
                <p className="font-semibold truncate">{p.title}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {p.date} · {p.zone} · {p.distanceKm} km · {p.paceSecKm ? formatPace(p.paceSecKm) : "—"}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0 tabular-nums text-[11px]">
                {p.strideLengthM != null && <span>{p.strideLengthM.toFixed(2)}m</span>}
                {p.ef != null && <span className="font-bold text-[#6d5ca6] dark:text-[#c4b5fd]">EF {p.ef.toFixed(2)}</span>}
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
