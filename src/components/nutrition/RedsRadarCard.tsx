import { ShieldAlert, ShieldCheck, AlertTriangle } from "lucide-react";
import type { RedsRadarReport } from "@/lib/nutrition/reds-radar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function RedsRadarCard({ report }: { report: RedsRadarReport }) {
  const badgeVariant =
    report.riskLevel === "high"
      ? "danger"
      : report.riskLevel === "moderate"
        ? "warning"
        : "success";
  const riskLabel =
    report.riskLevel === "high"
      ? "Risque élevé RED-S / LEA"
      : report.riskLevel === "moderate"
        ? "Vigilance"
        : "Zone sûre";

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2 min-w-0">
          {report.riskLevel === "high" ? (
            <ShieldAlert className="h-4 w-4 text-rose-500" />
          ) : report.riskLevel === "moderate" ? (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          ) : (
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
          )}
          <CardTitle>Radar RED-S / Disponibilité Énergétique</CardTitle>
        </div>
        <Badge variant={badgeVariant}>
          {riskLabel} ({report.score}/100)
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <p className="text-muted-foreground">
          Masse maigre estimée (Boer) : <strong>{report.estimatedFfmKg} kg</strong>
          {report.energyAvailabilityKcalKgFfm != null && (
            <>
              {" "}
              · EA 7j : <strong>{report.energyAvailabilityKcalKgFfm} kcal/kg FFM</strong>
            </>
          )}
        </p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {report.signals.map((sig) => (
            <div
              key={sig.key}
              className="flex items-start justify-between gap-2 rounded-lg border border-border px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="font-medium">{sig.label}</p>
                <p className="text-[11px] text-muted-foreground">{sig.detail}</p>
              </div>
              <Badge
                className="shrink-0"
                variant={
                  sig.status === "alert"
                    ? "danger"
                    : sig.status === "warn"
                      ? "warning"
                      : "success"
                }
              >
                {sig.status === "alert" ? "Alerte" : sig.status === "warn" ? "Vigilance" : "OK"}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
