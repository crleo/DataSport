import type { FosterSummary, Load3dSummary } from "@/lib/physiology/analytics";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function Load3dFosterCard({
  foster,
  load7,
  load28,
}: {
  foster: FosterSummary;
  load7: Load3dSummary;
  load28: Load3dSummary;
}) {
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>Charge 3D &amp; Monotonie de Foster (7j / 28j)</CardTitle>
        <Badge variant={foster.alertHighMonotony ? "danger" : "success"}>
          Monotonie {foster.monotony}
          {foster.alertHighMonotony ? " (> 2.0 !)" : ""}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">Métabolique (7j / 28j)</p>
            <p className="font-semibold text-sm">
              {load7.metabolic.tss} / {load28.metabolic.tss} TSS
            </p>
            <p className="text-[11px] text-muted-foreground">
              TRIMP {load7.metabolic.trimp} · sRPE {foster.weeklySrpe}
            </p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">Mécanique (7j / 28j)</p>
            <p className="font-semibold text-sm">
              {load7.mechanical.runKm} / {load28.mechanical.runKm} km
            </p>
            <p className="text-[11px] text-muted-foreground">
              D+ {load7.mechanical.elevationM}m · {load7.mechanical.tonnageKg} kg muscu
            </p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">Neuromusculaire (7j)</p>
            <p className="font-semibold text-sm">{load7.neuromuscular.z3Min} min Z3</p>
            <p className="text-[11px] text-muted-foreground">
              {load7.neuromuscular.heavySets} séries lourdes · Contrainte {foster.strain}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
