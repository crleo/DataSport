"use client";

import * as React from "react";
import { CalendarPlus, Check } from "lucide-react";
import type { CoachWorkoutImport } from "@/lib/schemas/workout";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { applySuggestedWorkoutAction } from "@/actions/coach";
import { formatDuration } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function SuggestedWorkoutCard({
  workoutJson,
}: {
  workoutJson: string;
}) {
  const [added, setAdded] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);

  let parsed: CoachWorkoutImport | null = null;
  try {
    parsed = JSON.parse(workoutJson) as CoachWorkoutImport;
  } catch {
    return null;
  }
  if (!parsed) return null;

  async function onAdd() {
    setBusy(true);
    setErr(null);
    const res = await applySuggestedWorkoutAction(workoutJson);
    setBusy(false);
    if (res.ok) setAdded(true);
    else setErr(res.message);
  }

  return (
    <div className="mt-2.5 rounded-xl border border-border bg-background/80 p-3 space-y-2 text-xs min-w-0 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <Badge className="shrink-0">{SPORT_LABELS[parsed.sport]}</Badge>
          <span className="font-semibold break-words">{parsed.title}</span>
          <span className="text-muted-foreground shrink-0">· {parsed.date}</span>
        </div>
        <Button size="sm" variant={added ? "secondary" : "default"} onClick={onAdd} disabled={busy || added}>
          {added ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              Ajoutée au calendrier
            </>
          ) : (
            <>
              <CalendarPlus className="h-3.5 w-3.5" />
              {busy ? "Ajout..." : "Ajouter au calendrier"}
            </>
          )}
        </Button>
      </div>

      {parsed.structure && parsed.structure.length > 0 && (
        <ul className="space-y-0.5 text-[11px] text-muted-foreground">
          {parsed.structure.map((s, idx) =>
            s.type === "repeat" ? (
              <li key={idx}>
                {s.repeats}× (
                {s.steps
                  .map((sub) => `${sub.label ?? sub.type} ${formatDuration(sub.durationSec)} ${sub.targetZone}`)
                  .join(" + ")}
                )
              </li>
            ) : (
              <li key={idx}>
                {s.label ?? s.type} · {formatDuration(s.durationSec)} · {s.targetZone}
              </li>
            )
          )}
        </ul>
      )}
      {err && <p className="text-destructive">{err}</p>}
    </div>
  );
}
