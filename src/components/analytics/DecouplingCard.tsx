import type { DecouplingPoint } from "@/lib/physiology/analytics";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function DecouplingCard({ points }: { points: DecouplingPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Découplage aérobie (Pw:Hr / Pa:Hr — cible &lt; 5 %)</CardTitle>
      </CardHeader>
      <CardContent>
        {points.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Aucune séance avec séries FC + Puissance/Vitesse suffisantes pour le découplage.
          </p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {[...points].reverse().map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="font-medium truncate">
                    {p.title}{" "}
                    <span className="text-muted-foreground font-normal">
                      · {SPORT_LABELS[p.sport]}
                    </span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {p.date}
                    {p.efficiencyFactor != null ? ` · EF ${p.efficiencyFactor.toFixed(2)}` : ""}
                  </p>
                </div>
                <Badge
                  variant={
                    p.decouplingPct <= 5
                      ? "success"
                      : p.decouplingPct <= 8
                        ? "warning"
                        : "danger"
                  }
                >
                  {p.decouplingPct > 0 ? "+" : ""}
                  {p.decouplingPct}%
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
