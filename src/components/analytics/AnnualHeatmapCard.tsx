"use client";

import * as React from "react";
import Link from "next/link";
import { Flame } from "lucide-react";
import { addDays, listDateRange, startOfIsoWeek } from "@/lib/date";
import type { SportType } from "@/lib/schemas/settings";
import { formatDuration } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface HeatmapWorkoutItem {
  id: string;
  date: string;
  sport: SportType;
  title: string;
  durationSec: number | null;
  distanceM: number | null;
  tss: number | null;
}

type MetricKey = "tss" | "duration" | "distance";
type SportFilter = "all" | "run" | "bike" | "swim" | "strength";

function intensityClass(val: number, max: number): string {
  if (val <= 0 || max <= 0) return "bg-secondary/55";
  const r = val / max;
  if (r < 0.25) return "bg-[#80c4a8]/30";
  if (r < 0.5) return "bg-[#80c4a8]/55";
  if (r < 0.78) return "bg-[#c4b5fd]/75";
  return "bg-[#c4b5fd]";
}

export function AnnualHeatmapCard({
  workouts,
  today,
}: {
  workouts: HeatmapWorkoutItem[];
  today: string;
}) {
  const [metric, setMetric] = React.useState<MetricKey>("tss");
  const [sport, setSport] = React.useState<SportFilter>("all");
  const [hovered, setHovered] = React.useState<string | null>(null);

  const startMonday = React.useMemo(
    () => startOfIsoWeek(addDays(today, -363)),
    [today]
  );
  const allDates = React.useMemo(
    () => listDateRange(startMonday, today),
    [startMonday, today]
  );

  const byDate = React.useMemo(() => {
    const map = new Map<string, { val: number; count: number; dur: number; tss: number; dist: number }>();
    for (const w of workouts) {
      if (sport !== "all" && w.sport !== sport) continue;
      const cur = map.get(w.date) ?? { val: 0, count: 0, dur: 0, tss: 0, dist: 0 };
      const tss = w.tss ?? 0;
      const dur = w.durationSec ?? 0;
      const dist = (w.distanceM ?? 0) / 1000;
      cur.count += 1;
      cur.tss += tss;
      cur.dur += dur;
      cur.dist += dist;
      cur.val += metric === "tss" ? tss : metric === "duration" ? dur / 60 : dist;
      map.set(w.date, cur);
    }
    return map;
  }, [workouts, sport, metric]);

  const { weeks, maxVal, activeDays, weekStreak } = React.useMemo(() => {
    const cols: string[][] = [];
    for (let i = 0; i < allDates.length; i += 7) {
      cols.push(allDates.slice(i, i + 7));
    }
    let max = 0;
    let active = 0;
    for (const d of allDates) {
      const entry = byDate.get(d);
      if (entry && entry.count > 0) {
        active += 1;
        if (entry.val > max) max = entry.val;
      }
    }
    let streak = 0;
    for (let i = cols.length - 1; i >= 0; i--) {
      const hasActivity = cols[i].some((d) => (byDate.get(d)?.count ?? 0) > 0);
      if (hasActivity) streak += 1;
      else if (i < cols.length - 1) break;
    }
    return { weeks: cols, maxVal: max, activeDays: active, weekStreak: streak };
  }, [allDates, byDate]);

  const hoveredEntry = hovered ? byDate.get(hovered) : null;

  return (
    <Card>
      <CardHeader className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="inline-flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-[#c4b5fd]" />
              Assiduité annuelle (365j)
            </CardTitle>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {activeDays} jours actifs · Série en cours : {weekStreak} semaine{weekStreak > 1 ? "s" : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-lg border border-border p-0.5 text-[10.5px]">
              {([
                ["tss", "TSS"],
                ["duration", "Durée"],
                ["distance", "Dist."],
              ] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMetric(k)}
                  className={`rounded-md px-2 py-0.5 cursor-pointer ${
                    metric === k ? "bg-secondary font-semibold" : "text-muted-foreground"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-lg border border-border p-0.5 text-[10.5px]">
              {([
                ["all", "Tous"],
                ["run", "Course"],
                ["bike", "Vélo"],
                ["swim", "Nat."],
                ["strength", "Muscu"],
              ] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSport(k)}
                  className={`rounded-md px-1.5 py-0.5 cursor-pointer ${
                    sport === k ? "bg-secondary font-semibold" : "text-muted-foreground"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-[3px]">
            {weeks.map((week) => (
              <div key={week[0]} className="flex flex-col gap-[3px]">
                {week.map((date) => {
                  const info = byDate.get(date);
                  return (
                    <Link
                      key={date}
                      href={`/calendar?week=${date}`}
                      onMouseEnter={() => setHovered(date)}
                      onFocus={() => setHovered(date)}
                      className={`h-[11px] w-[11px] rounded-[3px] transition-transform hover:scale-125 ${intensityClass(
                        info?.val ?? 0,
                        maxVal
                      )}`}
                      aria-label={`${date} : ${info?.count ?? 0} séance(s)`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground min-h-[18px]">
          <span>
            {hovered
              ? hoveredEntry
                ? `${hovered} · ${hoveredEntry.count} séance(s) · ${formatDuration(hoveredEntry.dur)} · ${hoveredEntry.dist.toFixed(1)} km · ${Math.round(hoveredEntry.tss)} TSS`
                : `${hovered} · Repos`
              : "Survole une case pour le détail ou clique pour ouvrir la semaine."}
          </span>
          <div className="inline-flex items-center gap-1 text-[10px]">
            <span>Moins</span>
            <span className="h-2.5 w-2.5 rounded-[2px] bg-secondary/55" />
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#80c4a8]/30" />
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#80c4a8]/55" />
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#c4b5fd]/75" />
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#c4b5fd]" />
            <span>Plus</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
