"use client";

import * as React from "react";
import { Activity, ChevronRight, Flame, Heart, Mountain } from "lucide-react";
import type { WorkoutRow } from "@/db/schema";
import type { WorkoutAnalyticsData } from "@/lib/schemas/workout";
import { formatFrDateLabel } from "@/lib/date";
import { formatDuration, formatPace } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { SPORT_ACCENT } from "@/components/calendar/sport-styles";
import { QuickRpeBar } from "./QuickRpeBar";

const SOURCE_LABELS: Record<WorkoutRow["source"], string> = {
  strava: "Strava",
  fit: "FIT",
  gpx: "GPX",
  tcx: "TCX",
  manual: "Manuel",
  ai_import: "Coach IA",
};

function parseAnalytics(raw: string | null): WorkoutAnalyticsData | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as WorkoutAnalyticsData;
  } catch {
    return null;
  }
}

function ActivitySparkline({
  points,
  metric,
}: {
  points: number[];
  metric: "hr" | "elev" | "pace";
}) {
  const uid = React.useId().replace(/:/g, "");
  const w = 320;
  const h = 58;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = Math.max(1, max - min);

  const coords = points.map((v, i) => {
    const x = (i / Math.max(1, points.length - 1)) * w;
    const norm = metric === "pace" ? 1 - (v - min) / span : (v - min) / span;
    const y = h - 6 - norm * (h - 14);
    return { x, y };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;
  const stroke = metric === "hr" ? "#df8492" : metric === "elev" ? "#ebe0a8" : "#c4b5fd";
  const label = metric === "hr" ? "Profil FC" : metric === "elev" ? "Profil altitude" : "Profil allure";

  return (
    <div className="rounded-xl border border-border/70 bg-secondary/25 px-3 pt-2 pb-1.5">
      <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
        <span className="uppercase tracking-wider font-semibold">{label}</span>
        <span className="tabular-nums">
          {metric === "elev"
            ? `${Math.round(min)}–${Math.round(max)} m`
            : metric === "hr"
              ? `${Math.round(min)}–${Math.round(max)} bpm`
              : "Série activité"}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-14 overflow-visible" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`sp-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#sp-${uid})`} />
        <path d={linePath} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** Strava-inspired Last Activity spotlight card with KPIs, 3-zone bar, and inline sparkline. */
export function LastActivityCard({
  workout,
  sparkline,
  onSelect,
}: {
  workout: WorkoutRow | null;
  sparkline: { points: number[]; metric: "hr" | "elev" | "pace" } | null;
  onSelect: (w: WorkoutRow) => void;
}) {
  if (!workout) {
    return (
      <Card>
        <CardContent className="p-4 flex items-center gap-3 text-xs text-muted-foreground">
          <Activity className="h-4 w-4 text-[#c4b5fd] shrink-0" />
          <span>Aucune activité réalisée pour le moment — importe une séance ou valide celle du jour.</span>
        </CardContent>
      </Card>
    );
  }

  const accent = SPORT_ACCENT[workout.sport];
  const analytics = parseAnalytics(workout.analyticsJson);
  const totalZoneSec = analytics
    ? analytics.zoneSec.z1 + analytics.zoneSec.z2 + analytics.zoneSec.z3
    : 0;

  const paceOrPower =
    workout.sport === "run" && workout.avgPaceSecKm
      ? { label: "Allure", value: formatPace(workout.avgPaceSecKm) }
      : workout.sport === "bike" && (workout.normalizedPowerW || workout.avgPowerW)
        ? { label: "Puissance", value: `${Math.round(workout.normalizedPowerW ?? workout.avgPowerW ?? 0)} W` }
        : workout.avgHr
          ? { label: "FC moy.", value: `${Math.round(workout.avgHr)} bpm` }
          : { label: "TSS", value: workout.tss ? `${Math.round(workout.tss)}` : "—" };

  return (
    <Card
      onClick={() => onSelect(workout)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onSelect(workout);
      }}
      className="tactile cursor-pointer hover:border-[#c4b5fd]/45"
    >
      <CardContent className="p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Dernière activité
              </span>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${accent.badge}`}>
                {accent.short}
              </span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                {SOURCE_LABELS[workout.source]}
              </span>
            </div>
            <h2 className="text-base font-extrabold tracking-tight leading-snug truncate">
              {workout.title}
            </h2>
            <p className="text-[11px] text-muted-foreground">{formatFrDateLabel(workout.date)}</p>
          </div>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-secondary/70 text-muted-foreground shrink-0">
            <ChevronRight className="h-4 w-4" />
          </span>
        </div>

        {/* Strava-style bold KPI row */}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          <div className="rounded-xl bg-secondary/40 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Durée</p>
            <p className="text-sm sm:text-base font-extrabold tabular-nums mt-0.5">
              {formatDuration(workout.durationSec ?? workout.plannedDurationSec)}
            </p>
          </div>
          <div className="rounded-xl bg-secondary/40 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Distance</p>
            <p className="text-sm sm:text-base font-extrabold tabular-nums mt-0.5">
              {workout.distanceM ? `${(workout.distanceM / 1000).toFixed(2)} km` : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-secondary/40 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{paceOrPower.label}</p>
            <p className="text-sm sm:text-base font-extrabold tabular-nums mt-0.5">{paceOrPower.value}</p>
          </div>
          <div className="hidden sm:block rounded-xl bg-secondary/40 px-3 py-2">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">D+ / Charge</p>
            <p className="text-sm sm:text-base font-extrabold tabular-nums mt-0.5">
              {workout.elevationGainM ? `${Math.round(workout.elevationGainM)} m` : workout.tss ? `${Math.round(workout.tss)} TSS` : "—"}
            </p>
          </div>
        </div>

        {sparkline && <ActivitySparkline points={sparkline.points} metric={sparkline.metric} />}

        <QuickRpeBar workoutId={workout.id} initialRpe={workout.rpe} />

        {/* Compact secondary telemetry & 3-zone bar */}
        <div className="space-y-2">
          {analytics && totalZoneSec > 0 && (
            <div className="space-y-1">
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div className="bg-[#80c4a8]" style={{ width: `${(analytics.zoneSec.z1 / totalZoneSec) * 100}%` }} />
                <div className="bg-[#ebe0a8]" style={{ width: `${(analytics.zoneSec.z2 / totalZoneSec) * 100}%` }} />
                <div className="bg-[#df8492]" style={{ width: `${(analytics.zoneSec.z3 / totalZoneSec) * 100}%` }} />
              </div>
              <div className="flex items-center justify-between text-[10.5px] text-muted-foreground tabular-nums">
                <span>
                  Z1 {Math.round((analytics.zoneSec.z1 / totalZoneSec) * 100)}% · Z2{" "}
                  {Math.round((analytics.zoneSec.z2 / totalZoneSec) * 100)}% · Z3{" "}
                  {Math.round((analytics.zoneSec.z3 / totalZoneSec) * 100)}%
                </span>
                <span className="inline-flex items-center gap-2">
                  {workout.avgHr ? (
                    <span className="inline-flex items-center gap-0.5">
                      <Heart className="h-3 w-3 text-[#df8492]" />
                      {Math.round(workout.avgHr)}
                    </span>
                  ) : null}
                  {workout.elevationGainM ? (
                    <span className="inline-flex items-center gap-0.5">
                      <Mountain className="h-3 w-3 text-[#ebe0a8]" />
                      {Math.round(workout.elevationGainM)}m
                    </span>
                  ) : null}
                  {workout.tss ? (
                    <span className="inline-flex items-center gap-0.5">
                      <Flame className="h-3 w-3 text-[#c4b5fd]" />
                      {Math.round(workout.tss)}
                    </span>
                  ) : null}
                </span>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
