import Link from "next/link";
import { AlertTriangle, SlidersHorizontal, TrendingUp } from "lucide-react";
import type {
  InterferenceConflict,
  ThresholdSuggestion,
} from "@/lib/physiology/records";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Threshold upgrade suggestions & Endurance/Strength interference conflicts (no PRs). */
export function RecordsAndConflictsCard({
  suggestions,
  conflicts,
}: {
  suggestions: ThresholdSuggestion[];
  conflicts: InterferenceConflict[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#c4b5fd]" />
            <CardTitle>Calibration des seuils 3 Zones</CardTitle>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/profile?tab=zones">Ajuster</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-2.5 text-xs">
          {suggestions.length === 0 ? (
            <p className="text-muted-foreground">
              Tes seuils LT1 / LT2 actuels sont cohérents avec tes dernières séances analysées.
            </p>
          ) : (
            suggestions.map((s) => (
              <div
                key={s.metric}
                className="rounded-xl border border-[#80c4a8]/35 bg-[#80c4a8]/10 p-3 flex items-start gap-2.5"
              >
                <TrendingUp className="h-4 w-4 text-[#80c4a8] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Suggestion {s.metric} : {s.currentValue} →{" "}
                    <span className="text-[#2e7d5f] dark:text-[#80c4a8]">{s.suggestedValue}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{s.reason}</p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#ebe0a8]" />
            <CardTitle>Interférences Endurance intense ↔ Musculation (±1j)</CardTitle>
          </div>
          <Badge variant={conflicts.length > 0 ? "warning" : "success"}>
            {conflicts.length} détecté(s)
          </Badge>
        </CardHeader>
        <CardContent className="text-xs">
          {conflicts.length === 0 ? (
            <p className="text-muted-foreground">
              Aucun conflit d&apos;interférence détecté sur la période (bon espacement entre séances Z3 et musculation lourde).
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {conflicts.map((c, idx) => (
                <li key={idx} className="py-2 space-y-0.5">
                  <p className="font-semibold">
                    {c.dateA} ({c.titleA}) ↔ {c.dateB} ({c.titleB})
                  </p>
                  <p className="text-[11px] text-muted-foreground">{c.advice}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
