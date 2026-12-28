import { Award, TrendingUp } from "lucide-react";
import type { PersonalRecordItem, ThresholdSuggestion } from "@/lib/physiology/records";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ProfileRecordsCard({
  records,
  suggestions,
}: {
  records: PersonalRecordItem[];
  suggestions: ThresholdSuggestion[];
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#8a6d1f] dark:text-[#ebe0a8]" />
          <CardTitle>Records personnels (PRs) &amp; Suggestions</CardTitle>
        </div>
        <Badge variant="secondary">{records.length} PR{records.length > 1 ? "s" : ""}</Badge>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        {suggestions.length > 0 && (
          <div className="space-y-1.5">
            {suggestions.map((s) => (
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
            ))}
          </div>
        )}

        {records.length === 0 ? (
          <p className="text-muted-foreground">
            Aucun record personnel détecté pour l&apos;instant — importe tes séances course ou vélo pour alimenter automatiquement ton palmarès.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {records.map((r) => (
              <div
                key={r.label}
                className="rounded-xl border border-border/80 bg-secondary/35 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-bold text-foreground">{r.label}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {r.date} · {r.workoutTitle}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg border border-[#ebe0a8]/40 bg-[#ebe0a8]/15 px-2.5 py-1 text-xs font-extrabold tabular-nums text-[#8a6d1f] dark:text-[#ebe0a8]">
                  {r.value}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
