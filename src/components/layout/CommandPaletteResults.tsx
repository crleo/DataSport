"use client";

import { Activity, FileText, Layers, Map } from "lucide-react";
import type { SportType } from "@/lib/schemas/settings";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { formatDuration } from "@/lib/utils";

export interface SearchResponse {
  workouts: Array<{
    id: string;
    date: string;
    sport: SportType;
    status: string;
    title: string;
    durationSec: number | null;
    plannedDurationSec: number | null;
    distanceM: number | null;
    tss: number | null;
  }>;
  templates: Array<{
    id: string;
    name: string;
    sport: SportType;
    estimatedDurationSec: number | null;
  }>;
  plans: Array<{ id: string; name: string; sport: SportType; goalDate: string }>;
  races: Array<{ id: string; name: string; sport: string; raceDate: string; distanceM: number }>;
}

export function CommandPaletteResults({
  results,
  loading,
  onNavigate,
}: {
  results: SearchResponse | null;
  loading: boolean;
  onNavigate: (href: string) => void;
}) {
  if (!results && loading) {
    return <p className="text-center text-[11px] text-muted-foreground py-3">Recherche...</p>;
  }
  if (!results) return null;

  const hasSecondary =
    results.plans.length > 0 || results.races.length > 0 || results.templates.length > 0;
  const empty = results.workouts.length === 0 && !hasSecondary;

  return (
    <>
      {results.workouts.length > 0 && (
        <div className="space-y-1">
          <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Séances ({results.workouts.length})
          </p>
          {results.workouts.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onNavigate(`/workouts/${w.id}`)}
              className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left hover:bg-secondary/70 cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Activity className="h-3.5 w-3.5 text-[#80c4a8] shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold truncate">{w.title}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {w.date} · {SPORT_LABELS[w.sport]} ·{" "}
                    {formatDuration(w.durationSec ?? w.plannedDurationSec)}
                    {w.distanceM ? ` · ${(w.distanceM / 1000).toFixed(1)} km` : ""}
                  </p>
                </div>
              </div>
              {w.tss ? (
                <span className="text-[10.5px] font-semibold tabular-nums text-muted-foreground shrink-0">
                  {Math.round(w.tss)} TSS
                </span>
              ) : null}
            </button>
          ))}
        </div>
      )}

      {hasSecondary && (
        <div className="space-y-1">
          <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Plans, Courses &amp; Modèles
          </p>
          {results.plans.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onNavigate(`/plans?id=${p.id}`)}
              className="w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left hover:bg-secondary/70 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Layers className="h-3.5 w-3.5 text-[#c4b5fd] shrink-0" />
                <span className="truncate font-medium">{p.name}</span>
              </span>
              <span className="text-[10px] text-muted-foreground shrink-0">{p.goalDate}</span>
            </button>
          ))}
          {results.races.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => onNavigate(`/race?id=${r.id}`)}
              className="w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left hover:bg-secondary/70 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Map className="h-3.5 w-3.5 text-[#ebe0a8] shrink-0" />
                <span className="truncate font-medium">{r.name}</span>
              </span>
              <span className="text-[10px] text-muted-foreground shrink-0">
                {(r.distanceM / 1000).toFixed(1)} km
              </span>
            </button>
          ))}
          {results.templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onNavigate("/calendar")}
              className="w-full flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left hover:bg-secondary/70 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <span className="truncate">{t.name}</span>
              </span>
              <span className="text-[10px] text-muted-foreground shrink-0">
                {SPORT_LABELS[t.sport]}
              </span>
            </button>
          ))}
        </div>
      )}

      {!loading && empty && (
        <p className="text-center text-muted-foreground py-4">Aucun résultat trouvé.</p>
      )}
    </>
  );
}
