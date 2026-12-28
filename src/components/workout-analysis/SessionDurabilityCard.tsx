import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutDurabilityData } from "@/lib/schemas/workout";
import { cn, formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RingGauge } from "@/components/ui/ring-gauge";

interface DriftRow {
  label: string;
  first: string;
  second: string;
  driftPct: number | null;
  lowerIsBetter?: boolean;
}

export function SessionDurabilityCard({
  durability,
  decouplingPct,
  sport,
}: {
  durability?: WorkoutDurabilityData;
  decouplingPct: number | null;
  sport: SportType;
}) {
  if (!durability || (durability.score == null && durability.firstHalfAvgHr == null)) {
    return null;
  }

  const rows: DriftRow[] = [];
  if (durability.firstHalfAvgHr != null && durability.secondHalfAvgHr != null) {
    rows.push({
      label: "Fréquence cardiaque",
      first: `${durability.firstHalfAvgHr} bpm`,
      second: `${durability.secondHalfAvgHr} bpm`,
      driftPct: durability.hrDriftPct,
      lowerIsBetter: true,
    });
  }
  if (sport === "run" && durability.firstHalfPaceSecKm != null && durability.secondHalfPaceSecKm != null) {
    rows.push({
      label: "Allure",
      first: formatPace(durability.firstHalfPaceSecKm),
      second: formatPace(durability.secondHalfPaceSecKm),
      driftPct: durability.paceDriftPct,
      lowerIsBetter: true,
    });
  }
  if (sport === "bike" && durability.firstHalfPowerW != null && durability.secondHalfPowerW != null) {
    rows.push({
      label: "Puissance",
      first: `${durability.firstHalfPowerW} W`,
      second: `${durability.secondHalfPowerW} W`,
      driftPct: durability.powerDriftPct,
      lowerIsBetter: false,
    });
  }
  if (durability.firstHalfCadence != null && durability.secondHalfCadence != null) {
    rows.push({
      label: "Cadence",
      first: `${durability.firstHalfCadence} ${sport === "run" ? "spm" : "rpm"}`,
      second: `${durability.secondHalfCadence} ${sport === "run" ? "spm" : "rpm"}`,
      driftPct: durability.cadenceDriftPct,
    });
  }
  if (sport === "run" && durability.firstHalfStrideM != null && durability.secondHalfStrideM != null) {
    rows.push({
      label: "Longueur de foulée",
      first: `${durability.firstHalfStrideM.toFixed(2)} m`,
      second: `${durability.secondHalfStrideM.toFixed(2)} m`,
      driftPct: durability.strideDriftPct,
      lowerIsBetter: false,
    });
  }
  if (sport === "run" && durability.firstHalfGctMs != null && durability.secondHalfGctMs != null) {
    rows.push({
      label: "Contact au sol (GCT)",
      first: `${durability.firstHalfGctMs} ms`,
      second: `${durability.secondHalfGctMs} ms`,
      driftPct: durability.gctDriftPct,
      lowerIsBetter: true,
    });
  }

  const score = durability.score ?? 0;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle>Durabilité &amp; Dérive (1re vs 2e moitié)</CardTitle>
          <p className="text-[11px] text-muted-foreground mt-1">
            Stabilité physiologique et biomécanique après échauffement
          </p>
        </div>
        {durability.isLongSession && (
          <span className="rounded-full bg-[#ebe0a8]/20 px-2.5 py-0.5 text-[10.5px] font-bold text-[#8a6d1f] dark:text-[#ebe0a8]">
            Sortie longue
          </span>
        )}
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-12 items-center">
        {durability.score != null && (
          <div className="md:col-span-3 flex justify-center">
            <RingGauge
              value={score}
              max={100}
              size={106}
              strokeWidth={8}
              valueText={`${score}`}
              sublabel={
                decouplingPct != null
                  ? `${sport === "bike" ? "Pw:Hr" : "Pa:Hr"} ${decouplingPct > 0 ? "+" : ""}${decouplingPct}%`
                  : "/ 100"
              }
              label="Indice Durabilité"
              tone={score >= 78 ? "good" : score >= 58 ? "yellow" : "alert"}
            />
          </div>
        )}

        <div className={cn("overflow-x-auto", durability.score != null ? "md:col-span-9" : "md:col-span-12")}>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-left text-[10.5px] uppercase tracking-wider text-muted-foreground">
                <th className="py-2 pr-2">Métrique</th>
                <th className="py-2 px-2">1re moitié</th>
                <th className="py-2 px-2">2e moitié</th>
                <th className="py-2 pl-2 text-right">Dérive</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 tabular-nums">
              {rows.map((r) => {
                const isDriftAlert =
                  r.driftPct != null &&
                  ((r.lowerIsBetter === true && r.driftPct > 4) ||
                    (r.lowerIsBetter === false && r.driftPct < -3.5));
                const isDriftGood = r.driftPct != null && Math.abs(r.driftPct) <= 2.5;
                return (
                  <tr key={r.label}>
                    <td className="py-2.5 pr-2 font-semibold">{r.label}</td>
                    <td className="py-2.5 px-2 text-muted-foreground">{r.first}</td>
                    <td className="py-2.5 px-2 font-medium">{r.second}</td>
                    <td className="py-2.5 pl-2 text-right">
                      {r.driftPct != null ? (
                        <span
                          className={cn(
                            "inline-block rounded-full px-2 py-0.5 text-[10.5px] font-bold",
                            isDriftAlert
                              ? "bg-[#df8492]/15 text-[#b84b5d] dark:text-[#df8492]"
                              : isDriftGood
                                ? "bg-[#80c4a8]/15 text-[#2e7d5f] dark:text-[#80c4a8]"
                                : "bg-secondary text-muted-foreground"
                          )}
                        >
                          {r.driftPct > 0 ? "+" : ""}
                          {r.driftPct}%
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
