"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Clock, Route, Mountain, ChevronRight } from "lucide-react";
import type { WorkoutRow } from "@/db/schema";
import type { SportType } from "@/lib/schemas/settings";
import { formatDuration } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { SPORT_ACCENT } from "@/components/calendar/sport-styles";

interface SportBucket {
  sport: SportType;
  durSec: number;
  distM: number;
  count: number;
}

/**
 * Weekly summary since Monday: total hours, total distance, progress vs planned,
 * and per-sport breakdown pills (Course / Vélo / Natation / etc.).
 */
export function WeeklySummaryCard({
  weekWorkouts,
  mondayLabel,
}: {
  weekWorkouts: WorkoutRow[];
  mondayLabel: string;
}) {
  let doneDur = 0;
  let plannedDur = 0;
  let doneDist = 0;
  let plannedDist = 0;
  let doneElev = 0;
  let doneCount = 0;
  let totalActiveCount = 0;

  const bySportMap = new Map<SportType, SportBucket>();

  for (const w of weekWorkouts) {
    if (w.status === "skipped") continue;
    totalActiveCount += 1;
    const wPlannedDur = w.plannedDurationSec ?? w.durationSec ?? 0;
    const wPlannedDist = w.plannedDistanceM ?? w.distanceM ?? 0;
    plannedDur += wPlannedDur;
    plannedDist += wPlannedDist;

    if (w.status === "completed") {
      doneCount += 1;
      const d = w.durationSec ?? w.plannedDurationSec ?? 0;
      const m = w.distanceM ?? w.plannedDistanceM ?? 0;
      doneDur += d;
      doneDist += m;
      doneElev += w.elevationGainM ?? 0;

      const cur = bySportMap.get(w.sport) ?? { sport: w.sport, durSec: 0, distM: 0, count: 0 };
      cur.durSec += d;
      cur.distM += m;
      cur.count += 1;
      bySportMap.set(w.sport, cur);
    }
  }

  const durPct = plannedDur > 0 ? Math.min(100, Math.round((doneDur / plannedDur) * 100)) : 0;
  const distPct = plannedDist > 0 ? Math.min(100, Math.round((doneDist / plannedDist) * 100)) : 0;
  const sportBreakdown = Array.from(bySportMap.values()).sort((a, b) => b.durSec - a.durSec);

  return (
    <Card>
      <CardContent className="p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Bilan depuis lundi · {mondayLabel}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
              {doneCount}/{totalActiveCount} séance{totalActiveCount > 1 ? "s" : ""} réalisée{doneCount > 1 ? "s" : ""}
              {doneElev > 0 ? ` · ${Math.round(doneElev)} m D+` : ""}
            </p>
          </div>
          <Link
            href="/calendar"
            className="tactile inline-flex items-center gap-1 rounded-full bg-secondary/80 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
          >
            Calendrier
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {/* Weekly hours */}
          <div className="rounded-2xl border border-border/80 bg-secondary/35 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#7f6eb8] dark:text-[#c4b5fd]" />
                Temps hebdo
              </span>
              {plannedDur > 0 && <span className="tabular-nums">{durPct}%</span>}
            </div>
            <p className="text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums leading-none">
              {doneDur > 0 ? formatDuration(doneDur) : "0m"}
            </p>
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <motion.div
                  className="h-full rounded-full bg-[#c4b5fd]"
                  initial={{ width: 0 }}
                  animate={{ width: `${durPct}%` }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <p className="text-[10.5px] text-muted-foreground tabular-nums">
                {plannedDur > 0 ? `Prévu : ${formatDuration(plannedDur)}` : "Aucun volume prévu"}
              </p>
            </div>
          </div>

          {/* Weekly distance */}
          <div className="rounded-2xl border border-border/80 bg-secondary/35 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Route className="h-3.5 w-3.5 text-[#8a6d1f] dark:text-[#ebe0a8]" />
                Distance
              </span>
              {plannedDist > 0 && <span className="tabular-nums">{distPct}%</span>}
            </div>
            <p className="text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums leading-none">
              {(doneDist / 1000).toFixed(1)}{" "}
              <span className="text-xs font-semibold text-muted-foreground">km</span>
            </p>
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <motion.div
                  className="h-full rounded-full bg-[#ebe0a8]"
                  initial={{ width: 0 }}
                  animate={{ width: `${distPct}%` }}
                  transition={{ duration: 0.75, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
              <p className="text-[10.5px] text-muted-foreground tabular-nums">
                {plannedDist > 0 ? `Prévu : ${(plannedDist / 1000).toFixed(1)} km` : "Distance libre"}
              </p>
            </div>
          </div>
        </div>

        {/* Per-sport breakdown pills */}
        {sportBreakdown.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {sportBreakdown.map((b) => {
              const accent = SPORT_ACCENT[b.sport];
              return (
                <span
                  key={b.sport}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card px-2.5 py-1 text-[11px] tabular-nums"
                >
                  <span className={`h-2 w-2 rounded-full ${accent.dot}`} />
                  <span className="font-semibold">{accent.short}</span>
                  <span className="text-muted-foreground">
                    {b.distM > 0 ? `${(b.distM / 1000).toFixed(1)} km · ` : ""}
                    {formatDuration(b.durSec)}
                  </span>
                </span>
              );
            })}
            {doneElev > 50 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-card px-2.5 py-1 text-[11px] text-muted-foreground tabular-nums">
                <Mountain className="h-3 w-3 text-[#ebe0a8]" />
                {Math.round(doneElev)} m
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
