import Link from "next/link";
import { AlertTriangle, Award, TrendingUp } from "lucide-react";
import type {
  InterferenceConflict,
  PersonalRecordItem,
  ThresholdSuggestion,
} from "@/lib/physiology/records";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function RecordsAndConflictsCard({
  records,
  suggestions,
  conflicts,
}: {
  records: PersonalRecordItem[];
  suggestions: ThresholdSuggestion[];
  conflicts: InterferenceConflict[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2 min-w-0">
            <Award className="h-4 w-4 shrink-0" />
            <CardTitle>Records personnels (PRs) &amp; Suggestions seuils</CardTitle>
          </div>
          {suggestions.length > 0 && (
            <Button asChild size="sm" variant="outline">
              <Link href="/settings?tab=zones">Mettre à jour</Link>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {suggestions.length > 0 && (
            <div className="space-y-1.5">
              {suggestions.map((s) => (
                <div
                  key={s.metric}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/8 p-2.5 flex items-start gap-2"
                >
                  <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Suggestion {s.metric} : {s.currentValue} →{" "}
                      <span className="text-emerald-400">{s.suggestedValue}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">{s.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {records.length === 0 ? (
            <p className="text-muted-foreground">
              Aucun PR extrait pour le moment (importez vos séances course ou vélo avec capteur de puissance).
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {records.map((r) => (
                <li key={r.label} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="font-medium">{r.label}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {r.date} · {r.workoutTitle}
                    </p>
                  </div>
                  <Badge variant="outline" className="tabular-nums font-semibold">
                    {r.value}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="h-4 w-4 shrink-0" />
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
                  <p className="font-medium">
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
