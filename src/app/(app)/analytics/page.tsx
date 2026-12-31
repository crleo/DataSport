import Link from "next/link";
import { getAnalyticsPageData } from "@/db/queries/analytics";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RingGauge } from "@/components/ui/ring-gauge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PmcChart } from "@/components/analytics/PmcChart";
import { WeeklyComparisonCard } from "@/components/analytics/WeeklyComparisonCard";
import { VolumeChart } from "@/components/analytics/VolumeChart";
import { ZoneDistributionCard } from "@/components/analytics/ZoneDistributionCard";
import { DecouplingCard } from "@/components/analytics/DecouplingCard";
import { Load3dFosterCard } from "@/components/analytics/Load3dFosterCard";
import { RecordsAndConflictsCard } from "@/components/analytics/RecordsAndConflictsCard";
import { RedsRadarCard } from "@/components/nutrition/RedsRadarCard";
import { RunLabPanel } from "@/components/analytics/RunLabPanel";
import { BikeLabPanel } from "@/components/analytics/BikeLabPanel";
import { RecomputeAnalyticsButton } from "@/components/analytics/RecomputeAnalyticsButton";
import { RunPaceCurveCard } from "@/components/analytics/RunPaceCurveCard";
import { PaceDistributionCard } from "@/components/analytics/PaceDistributionCard";
import { PaceHrScatterCard } from "@/components/analytics/PaceHrScatterCard";
import { BikePowerCurveCard } from "@/components/analytics/BikePowerCurveCard";
import { PowerDistributionCard } from "@/components/analytics/PowerDistributionCard";
import { PowerHrScatterCard } from "@/components/analytics/PowerHrScatterCard";
import { FatigueDecayCard } from "@/components/analytics/FatigueDecayCard";
import { RecoveryOverviewCard } from "@/components/analytics/RecoveryOverviewCard";
import { HrvRhrTrendCard } from "@/components/analytics/HrvRhrTrendCard";
import { SleepWeightTrendCard } from "@/components/analytics/SleepWeightTrendCard";
import { LoadRecoveryScatterCard } from "@/components/analytics/LoadRecoveryScatterCard";
import { InjuryTimelineCard } from "@/components/analytics/InjuryTimelineCard";
import { AnnualHeatmapCard } from "@/components/analytics/AnnualHeatmapCard";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const activeRange = params.range === "180d" ? "180d" : params.range === "28d" ? "28d" : "90d";
  const defaultTab =
    params.tab === "run" || params.tab === "bike" || params.tab === "recovery"
      ? params.tab
      : "global";
  const data = await getAnalyticsPageData(activeRange);
  const th = data.profileThresholds;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-widest text-[#7f6eb8] dark:text-[#c4b5fd]">
            Data Science &amp; Physiologie
          </p>
          <h1 className="text-xl font-extrabold tracking-tight">Analyse &amp; Labo</h1>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <RecomputeAnalyticsButton outdatedCount={data.outdatedAnalyticsCount} />
          <div className="inline-flex items-center gap-1">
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
      </div>

      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="global">Vue globale</TabsTrigger>
          <TabsTrigger value="recovery">Récupération</TabsTrigger>
          <TabsTrigger value="run">Labo Course ({data.runLab.length})</TabsTrigger>
          <TabsTrigger value="bike">Labo Vélo ({data.bikeLab.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="global" className="space-y-4">
          <Card className="matte-hero">
            <CardContent className="p-3.5 sm:p-5 grid grid-cols-3 gap-2 items-center">
              <RingGauge
                value={Math.min(100, data.pmc.current.ctl)}
                max={100}
                size={94}
                valueText={`${Math.round(data.pmc.current.ctl)}`}
                sublabel={`ATL ${Math.round(data.pmc.current.atl)}`}
                label="Forme (CTL)"
              />
              <RingGauge
                value={Math.max(0, Math.min(100, 50 + data.pmc.current.tsb * 1.5))}
                max={100}
                size={94}
                valueText={`${data.pmc.current.tsb >= 0 ? "+" : ""}${Math.round(data.pmc.current.tsb)}`}
                sublabel={data.pmc.current.acwr != null ? `ACWR ${data.pmc.current.acwr}` : "ACWR —"}
                label="Fraîcheur (TSB)"
                tone={
                  data.pmc.current.tsb < -25
                    ? "alert"
                    : data.pmc.current.tsb >= 0
                      ? "good"
                      : "yellow"
                }
              />
              <RingGauge
                value={data.zones.d28.z1Pct}
                max={100}
                size={94}
                valueText={`${Math.round(data.zones.d28.z1Pct)}%`}
                sublabel={data.zones.d28.tidModel}
                label="Base Z1 (28j)"
                tone={data.zones.d28.z1Pct >= 75 ? "good" : "neutral"}
              />
            </CardContent>
          </Card>

          <WeeklyComparisonCard buckets={data.weeklyVolume} />
          <AnnualHeatmapCard workouts={data.annualWorkouts} today={data.today} />
          <PmcChart series={data.pmc.series} current={data.pmc.current} today={data.today} />
          <VolumeChart buckets={data.weeklyVolume} />

          <div className="grid gap-4 lg:grid-cols-2">
            <ZoneDistributionCard d7={data.zones.d7} d28={data.zones.d28} d90={data.zones.d90} />
            <Load3dFosterCard foster={data.foster} load7={data.load3d7} load28={data.load3d28} />
          </div>

          <RecordsAndConflictsCard
            suggestions={data.thresholdSuggestions}
            conflicts={data.interferenceConflicts}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <DecouplingCard points={data.decoupling} />
            <RedsRadarCard report={data.redsRadar} />
          </div>
        </TabsContent>

        <TabsContent value="recovery" className="space-y-4">
          <RecoveryOverviewCard stats={data.recoveryOverview} />
          <div className="grid gap-4 lg:grid-cols-2">
            <HrvRhrTrendCard series={data.recoverySeries} />
            <SleepWeightTrendCard series={data.recoverySeries} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <LoadRecoveryScatterCard correlation={data.loadRecovery} />
            <InjuryTimelineCard initialInjuries={data.injuries} />
          </div>
        </TabsContent>

        <TabsContent value="run" className="space-y-4">
          <RunPaceCurveCard model={data.runPaceModel} />
          <PaceHrScatterCard
            points={data.runScatter}
            lt1Hr={th.runLt1Hr}
            lt2Hr={th.runLt2Hr}
            lt1PaceSec={th.runLt1PaceSec}
            lt2PaceSec={th.runLt2PaceSec}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <PaceDistributionCard
              bins={data.runPaceBins}
              lt1PaceSec={th.runLt1PaceSec}
              lt2PaceSec={th.runLt2PaceSec}
            />
            <FatigueDecayCard buckets={data.runFatigueDecay} sport="run" />
          </div>
          <RunLabPanel points={data.runLab} />
        </TabsContent>

        <TabsContent value="bike" className="space-y-4">
          <BikePowerCurveCard model={data.bikePowerModel} />
          <PowerHrScatterCard
            points={data.bikeScatter}
            lt1Hr={th.bikeLt1Hr}
            lt2Hr={th.bikeLt2Hr}
            lt1Watts={th.bikeLt1Watts}
            lt2Watts={th.bikeLt2Watts}
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <PowerDistributionCard
              bins={data.bikePowerBins}
              lt1Watts={th.bikeLt1Watts}
              lt2Watts={th.bikeLt2Watts}
            />
            <FatigueDecayCard buckets={data.bikeFatigueDecay} sport="bike" />
          </div>
          <BikeLabPanel points={data.bikeLab} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
