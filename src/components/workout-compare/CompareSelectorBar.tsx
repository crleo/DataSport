"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import type { WorkoutRow } from "@/db/schema";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { formatDuration } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

function optionLabel(w: WorkoutRow): string {
  const dist = w.distanceM ? ` · ${(w.distanceM / 1000).toFixed(1)} km` : "";
  return `${w.date} — ${w.title} (${formatDuration(w.durationSec)}${dist})`;
}

export function CompareSelectorBar({
  workoutA,
  workoutB,
  suggestions,
  sameSportOptions,
  allOptions,
}: {
  workoutA: WorkoutRow;
  workoutB: WorkoutRow | null;
  suggestions: WorkoutRow[];
  sameSportOptions: WorkoutRow[];
  allOptions: WorkoutRow[];
}) {
  const router = useRouter();

  function navigate(nextA: string, nextB: string | null) {
    const qs = new URLSearchParams();
    qs.set("a", nextA);
    if (nextB && nextB !== nextA) qs.set("b", nextB);
    router.push(`/workouts/compare?${qs.toString()}`);
  }

  return (
    <Card>
      <CardContent className="p-3.5 sm:p-4 space-y-3 text-xs">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] items-end">
          <div className="space-y-1">
            <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#6d5ca6] dark:text-[#c4b5fd]">
              Séance A (référence)
            </label>
            <select
              value={workoutA.id}
              onChange={(e) => navigate(e.target.value, workoutB?.id ?? null)}
              className="w-full h-9 rounded-xl border border-border bg-secondary/40 px-2.5 text-xs"
            >
              {allOptions.map((w) => (
                <option key={w.id} value={w.id}>
                  [{SPORT_LABELS[w.sport]}] {optionLabel(w)}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!workoutB}
            onClick={() => workoutB && navigate(workoutB.id, workoutA.id)}
            aria-label="Inverser A et B"
            className="h-9 w-9 justify-self-center"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </Button>

          <div className="space-y-1">
            <label className="text-[10.5px] font-bold uppercase tracking-wider text-[#2e7d5f] dark:text-[#80c4a8]">
              Séance B (comparée — {SPORT_LABELS[workoutA.sport]})
            </label>
            <select
              value={workoutB?.id ?? ""}
              onChange={(e) => navigate(workoutA.id, e.target.value || null)}
              className="w-full h-9 rounded-xl border border-border bg-secondary/40 px-2.5 text-xs"
            >
              <option value="">Choisir une séance…</option>
              {sameSportOptions.map((w) => (
                <option key={w.id} value={w.id}>
                  {optionLabel(w)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {suggestions.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-border/60">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Suggestions similaires ({SPORT_LABELS[workoutA.sport]})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => {
                const active = s.id === workoutB?.id;
                return (
                  <Link
                    key={s.id}
                    href={`/workouts/compare?a=${workoutA.id}&b=${s.id}`}
                    className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                      active
                        ? "border-[#80c4a8] bg-[#80c4a8]/18 font-semibold text-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {s.date} · {s.title.slice(0, 26)}
                    {s.distanceM ? ` (${(s.distanceM / 1000).toFixed(1)}km)` : ""}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
