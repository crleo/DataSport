import Link from "next/link";
import { getRacePlansPageData } from "@/db/queries/race";
import type {
  RaceKmSplit,
  RaceNutritionPlan,
  RaceProfilePoint,
} from "@/lib/race/gpx-race-planner";
import { PrepaNavSwitch } from "@/components/plans/PrepaNavSwitch";
import { RaceGpxCreator } from "@/components/race/RaceGpxCreator";
import { RaceInteractiveProfile } from "@/components/race/RaceInteractiveProfile";
import { RaceSplitsCard } from "@/components/race/RaceSplitsCard";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function RacePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const params = await searchParams;
  const data = await getRacePlansPageData(params.id);

  const active = data.activePlan;
  const profilePoints = active
    ? (JSON.parse(active.profilePointsJson) as RaceProfilePoint[])
    : [];
  const splits = active ? (JSON.parse(active.splitsJson) as RaceKmSplit[]) : [];
  const nutrition = active
    ? (JSON.parse(active.nutritionPlanJson) as RaceNutritionPlan)
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold tracking-tight">Plan de course GPX</h1>
        <PrepaNavSwitch active="race" />
      </div>

      <RaceGpxCreator />

      {data.plans.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {data.plans.map((p) => (
            <Link
              key={p.id}
              href={`/race?id=${p.id}`}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs transition-colors",
                p.id === active?.id
                  ? "border-foreground bg-secondary font-semibold"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              )}
            >
              {p.name} ({(p.distanceM / 1000).toFixed(1)} km)
            </Link>
          ))}
        </div>
      )}

      {active && nutrition && (
        <>
          <RaceInteractiveProfile
            points={profilePoints}
            distanceM={active.distanceM}
            elevationGainM={active.elevationGainM}
            elevationLossM={active.elevationLossM}
          />
          <RaceSplitsCard plan={active} splits={splits} nutrition={nutrition} />
        </>
      )}
    </div>
  );
}
