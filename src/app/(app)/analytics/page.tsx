import Link from "next/link";
import { getAnalyticsPageData } from "@/db/queries/analytics";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RingGauge } from "@/components/ui/ring-gauge";
import { PmcChart } from "@/components/analytics/PmcChart";
import { VolumeChart } from "@/components/analytics/VolumeChart";
import { ZoneDistributionCard } from "@/components/analytics/ZoneDistributionCard";
import { DecouplingCard } from "@/components/analytics/DecouplingCard";
import { Load3dFosterCard } from "@/components/analytics/Load3dFosterCard";
import { RecordsAndConflictsCard } from "@/components/analytics/RecordsAndConflictsCard";
import { RedsRadarCard } from "@/components/nutrition/RedsRadarCard";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const params = await searchParams;
  const activeRange = params.range === "28d" || params.range === "180d" ? params.range : "90d";
  const data = await getAnalyticsPageData(activeRange);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Analyse &amp; Volume</h1>
          <p className="text-xs text-muted-foreground">
            PMC, 3 zones, découplage, PRs, suggestions seuils, interférences &amp; RED-S.
          </p>
        </div>

        <div className="flex items-center gap-1">
          {(["28d", "90d", "180d"] as const).map((r) => (
            <Button
              key={r}
              asChild
              size="sm"
              variant={activeRange === r ? "default" : "outline"}
            >
              <Link href={`/analytics?range=${r}`}>{r.replace("d", "j")}</Link>
            </Button>
          ))}
        </div>
      </div>

      {/* Whoop-style circular overview strip */}
      <Card>
        <CardContent className="p-4 grid grid-cols-3 gap-2 items-center">
          <RingGauge
            value={Math.min(100, data.pmc.current.ctl)}
            max={100}
            size={92}
            valueText={`${Math.round(data.pmc.current.ctl)}`}
            sublabel={`ATL ${Math.round(data.pmc.current.atl)}`}
            label="Forme (CTL)"
          />
          <RingGauge
            value={Math.max(0, Math.min(100, 50 + data.pmc.current.tsb * 1.5))}
            max={100}
            size={92}
            valueText={`${data.pmc.current.tsb >= 0 ? "+" : ""}${Math.round(data.pmc.current.tsb)}`}
            sublabel={data.pmc.current.acwr != null ? `ACWR ${data.pmc.current.acwr}` : "ACWR —"}
            label="Fraîcheur (TSB)"
            tone={
              data.pmc.current.tsb < -25
                ? "alert"
                : data.pmc.current.tsb >= 0
                  ? "good"
                  : "warn"
            }
          />
          <RingGauge
            value={data.zones.d28.z1Pct}
            max={100}
            size={92}
            valueText={`${Math.round(data.zones.d28.z1Pct)}%`}
            sublabel={data.zones.d28.tidModel}
            label="Base Z1 (28j)"
            tone={data.zones.d28.z1Pct >= 75 ? "good" : "neutral"}
          />
        </CardContent>
      </Card>

      <PmcChart
        series={data.pmc.series}
        current={data.pmc.current}
        today={data.today}
      />

      <VolumeChart buckets={data.weeklyVolume} />

      <div className="grid gap-4 lg:grid-cols-2">
        <ZoneDistributionCard
          d7={data.zones.d7}
          d28={data.zones.d28}
          d90={data.zones.d90}
        />
        <Load3dFosterCard
          foster={data.foster}
          load7={data.load3d7}
          load28={data.load3d28}
        />
      </div>

      <RecordsAndConflictsCard
        records={data.records}
        suggestions={data.thresholdSuggestions}
        conflicts={data.interferenceConflicts}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <DecouplingCard points={data.decoupling} />
        <RedsRadarCard report={data.redsRadar} />
      </div>
    </div>
  );
}
