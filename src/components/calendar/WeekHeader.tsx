"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Copy, Plus } from "lucide-react";
import { addDays, formatFrDateLabel } from "@/lib/date";
import { formatDuration } from "@/lib/utils";
import { duplicateWeekAction } from "@/actions/workouts";
import { Button } from "@/components/ui/button";

export function WeekHeader({
  mondayIso,
  sundayIso,
  totalDurationSec,
  totalDistanceM,
  totalElevationM,
  totalTss,
  onCreateWorkout,
}: {
  mondayIso: string;
  sundayIso: string;
  totalDurationSec: number;
  totalDistanceM: number;
  totalElevationM: number;
  totalTss: number;
  onCreateWorkout: () => void;
}) {
  const [dupMsg, setDupMsg] = React.useState<string | null>(null);
  const [duplicating, setDuplicating] = React.useState(false);

  async function onDuplicate() {
    setDuplicating(true);
    const res = await duplicateWeekAction(mondayIso);
    setDupMsg(res.message);
    setDuplicating(false);
    setTimeout(() => setDupMsg(null), 4000);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Button asChild variant="outline" size="icon" className="h-8 w-8 shrink-0">
            <Link href={`/calendar?week=${addDays(mondayIso, -7)}`} aria-label="Semaine précédente">
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/calendar">Aujourd&apos;hui</Link>
          </Button>
          <Button asChild variant="outline" size="icon" className="h-8 w-8 shrink-0">
            <Link href={`/calendar?week=${addDays(mondayIso, 7)}`} aria-label="Semaine suivante">
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="w-full sm:w-auto sm:ml-1 text-sm sm:text-lg font-extrabold tracking-tight">
            {formatFrDateLabel(mondayIso)} — {formatFrDateLabel(sundayIso)}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-border p-0.5 text-xs">
            <span className="rounded-md bg-secondary px-2 py-1 font-semibold text-foreground">
              Semaine
            </span>
            <Link
              href={`/calendar?view=month&month=${mondayIso.slice(0, 7)}`}
              className="rounded-md px-2 py-1 text-muted-foreground hover:text-foreground"
            >
              Mois
            </Link>
          </div>
          <Button variant="outline" size="sm" onClick={onDuplicate} disabled={duplicating}>
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dupliquer → S+1</span>
          </Button>
          <Button size="sm" onClick={onCreateWorkout}>
            <Plus className="h-4 w-4" />
            Séance
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>
          Volume : <strong className="text-foreground">{formatDuration(totalDurationSec)}</strong>
        </span>
        <span>
          Distance : <strong className="text-foreground">{(totalDistanceM / 1000).toFixed(1)} km</strong>
        </span>
        <span>
          D+ : <strong className="text-foreground">{Math.round(totalElevationM)} m</strong>
        </span>
        <span>
          TSS : <strong className="text-foreground">{Math.round(totalTss)}</strong>
        </span>
        {dupMsg && <span className="text-primary font-medium">{dupMsg}</span>}
      </div>
    </div>
  );
}
