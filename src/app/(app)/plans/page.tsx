import Link from "next/link";
import { getPlansPageData } from "@/db/queries/plans";
import { PrepaNavSwitch } from "@/components/plans/PrepaNavSwitch";
import { PlansStudioClient } from "@/components/plans/PlansStudioClient";
import { PlanDetailPanel } from "@/components/plans/PlanDetailPanel";
import { PlanPmcPreviewChart } from "@/components/plans/PlanPmcPreviewChart";
import { PlanChartsPanel } from "@/components/plans/PlanChartsPanel";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PlansPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const data = await getPlansPageData(params.id);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold tracking-tight">Plans &amp; Blocs</h1>
        <PrepaNavSwitch active="plans" />
      </div>

      <PlansStudioClient calibration={data.calibration} />

      {data.plans.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {data.plans.map((p) => (
            <Link
              key={p.id}
              href={`/plans?id=${p.id}`}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition-colors",
                p.id === data.activePlan?.id
                  ? "border-primary/50 bg-primary/10 font-semibold text-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              <span>{p.name}</span>
              <Badge variant="outline">{p.goalDate}</Badge>
            </Link>
          ))}
        </div>
      )}

      {data.activePlan && (
        <>
          <PlanChartsPanel metrics={data.activePlanMetrics} />
          <PlanPmcPreviewChart series={data.pmcProjection} today={data.today} />
          <PlanDetailPanel
            plan={data.activePlan}
            blocks={data.blocks}
            planWorkouts={data.planWorkouts}
            metadata={data.activePlanMetadata}
            today={data.today}
          />
        </>
      )}
    </div>
  );
}
