"use client";

import { ZoomIn } from "lucide-react";
import type { SportType } from "@/lib/schemas/settings";
import type { SelectionSummary } from "@/lib/physiology/chart-series";
import { formatDuration, formatPace } from "@/lib/utils";

export function SessionZoomSummaryBar({
  summary,
  label,
  sport,
}: {
  summary: SelectionSummary;
  label?: string | null;
  sport: SportType;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#c4b5fd]/35 bg-[#c4b5fd]/10 px-3 py-1.5 text-[11px] tabular-nums">
      <span className="inline-flex items-center gap-1 font-bold text-[#6d5ca6] dark:text-[#c4b5fd]">
        <ZoomIn className="h-3 w-3" />
        {label ?? "Sélection"}
      </span>
      <span>{formatDuration(summary.durationSec)}</span>
      {summary.distanceM > 0 && <span>{(summary.distanceM / 1000).toFixed(2)} km</span>}
      {sport === "run" && summary.avgPaceSecKm && (
        <span>Allure {formatPace(summary.avgPaceSecKm)}</span>
      )}
      {sport === "run" && summary.avgGapSecKm && (
        <span>GAP {formatPace(summary.avgGapSecKm)}</span>
      )}
      {summary.avgPowerW && <span>{summary.avgPowerW} W</span>}
      {summary.avgHr && <span>FC {summary.avgHr} bpm</span>}
      {summary.elevGainM > 0 && <span>+{summary.elevGainM}m</span>}
    </div>
  );
}
