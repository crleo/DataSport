import { CheckCircle2, Info, AlertTriangle } from "lucide-react";
import type { WorkoutAnalyticsData } from "@/lib/schemas/workout";
import type { SessionDiagnosticItem } from "@/lib/physiology/labs";
import { formatDuration } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

export function SessionDiagnosisCard({
  diagnosis,
  analytics,
}: {
  diagnosis: SessionDiagnosticItem[];
  analytics: WorkoutAnalyticsData;
}) {
  const totalZoneSec =
    analytics.zoneSec.z1 + analytics.zoneSec.z2 + analytics.zoneSec.z3;

  return (
    <Card className="matte-hero">
      <CardContent className="p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10.5px] font-bold uppercase tracking-widest text-[#7f6eb8] dark:text-[#c4b5fd]">
            Diagnostic automatique
          </p>
          {analytics.dominantZone && (
            <span className="rounded-full border border-border bg-secondary/70 px-2.5 py-0.5 text-[10.5px] font-bold">
              Dominante {analytics.dominantZone}
            </span>
          )}
        </div>

        {diagnosis.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Importe un fichier .fit complet (avec FC, allure/puissance et cadence) pour débloquer le diagnostic automatique de foulée et durabilité.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {diagnosis.map((item, idx) => {
              const Icon =
                item.tone === "good"
                  ? CheckCircle2
                  : item.tone === "warn"
                    ? AlertTriangle
                    : Info;
              const style =
                item.tone === "good"
                  ? "border-[#80c4a8]/35 bg-[#80c4a8]/10"
                  : item.tone === "warn"
                    ? "border-[#ebe0a8]/40 bg-[#ebe0a8]/12"
                    : "border-border/80 bg-secondary/35";
              const iconColor =
                item.tone === "good"
                  ? "text-[#80c4a8]"
                  : item.tone === "warn"
                    ? "text-[#8a6d1f] dark:text-[#ebe0a8]"
                    : "text-[#c4b5fd]";

              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 flex items-start gap-2.5 text-xs ${style}`}
                >
                  <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${iconColor}`} />
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold leading-snug">{item.title}</p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalZoneSec > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-border/60">
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground">
                Répartition 3 Zones ({analytics.zoneSource})
              </span>
              <span className="tabular-nums">
                Z1 {formatDuration(analytics.zoneSec.z1)} · Z2 {formatDuration(analytics.zoneSec.z2)} · Z3{" "}
                {formatDuration(analytics.zoneSec.z3)}
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="bg-[#80c4a8]"
                style={{ width: `${(analytics.zoneSec.z1 / totalZoneSec) * 100}%` }}
              />
              <div
                className="bg-[#ebe0a8]"
                style={{ width: `${(analytics.zoneSec.z2 / totalZoneSec) * 100}%` }}
              />
              <div
                className="bg-[#df8492]"
                style={{ width: `${(analytics.zoneSec.z3 / totalZoneSec) * 100}%` }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
