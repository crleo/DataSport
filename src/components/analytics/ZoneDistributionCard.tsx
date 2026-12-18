import type { ZoneWindowSummary } from "@/lib/physiology/analytics";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function ZoneRow({ z }: { z: ZoneWindowSummary }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold">{z.days} derniers jours</span>
        <Badge variant={z.tidModel === "Polarisé" ? "success" : "secondary"}>
          {z.tidModel}
        </Badge>
      </div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-secondary">
        <div className="bg-emerald-500" style={{ width: `${z.z1Pct}%` }} />
        <div className="bg-amber-500" style={{ width: `${z.z2Pct}%` }} />
        <div className="bg-rose-500" style={{ width: `${z.z3Pct}%` }} />
      </div>
      <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
        <span>Z1 (&lt;LT1) : <strong>{z.z1Pct}%</strong> ({z.z1Min}m)</span>
        <span>Z2 (LT1-LT2) : <strong>{z.z2Pct}%</strong> ({z.z2Min}m)</span>
        <span>Z3 (&gt;LT2) : <strong>{z.z3Pct}%</strong> ({z.z3Min}m)</span>
      </div>
    </div>
  );
}

export function ZoneDistributionCard({
  d7,
  d28,
  d90,
}: {
  d7: ZoneWindowSummary;
  d28: ZoneWindowSummary;
  d90: ZoneWindowSummary;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Distribution 3 Zones &amp; Polarisation (TID)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <ZoneRow z={d7} />
        <ZoneRow z={d28} />
        <ZoneRow z={d90} />
      </CardContent>
    </Card>
  );
}
