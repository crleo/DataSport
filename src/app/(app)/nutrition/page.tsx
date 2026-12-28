import { getNutritionPageData } from "@/db/queries/nutrition";
import { DayRibbon } from "@/components/nutrition/DayRibbon";
import { DejKpiHeader } from "@/components/nutrition/DejKpiHeader";
import { QuickStepsBar } from "@/components/nutrition/QuickStepsBar";
import { QuickIntakeBar } from "@/components/nutrition/QuickIntakeBar";
import { IntakeEntriesList } from "@/components/nutrition/IntakeEntriesList";
import { FavoritesSheet } from "@/components/nutrition/FavoritesSheet";
import { AiMealDialog } from "@/components/nutrition/AiMealDialog";
import { MetActivityDialog } from "@/components/nutrition/MetActivityDialog";
import { PeriWorkoutCard } from "@/components/nutrition/PeriWorkoutCard";
import { DejBreakdownDrawer } from "@/components/nutrition/DejBreakdownDrawer";
import { NutritionWeekView } from "@/components/nutrition/NutritionWeekView";

export const dynamic = "force-dynamic";

export default async function NutritionPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const data = await getNutritionPageData(params.date);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-widest text-[#7f6eb8] dark:text-[#c4b5fd]">
            Énergie &amp; Macros
          </p>
          <h1 className="text-xl font-extrabold tracking-tight">Nutrition &amp; DEJ</h1>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <MetActivityDialog date={data.selectedDate} />
          <DejBreakdownDrawer
            dej={data.dayDej}
            defaultTefMode={data.profile.tefMode}
          />
        </div>
      </div>

      <DayRibbon
        weekDates={data.weekDates}
        selectedDate={data.selectedDate}
        today={data.today}
      />

      <DejKpiHeader dej={data.dayDej} />

      <QuickStepsBar
        date={data.selectedDate}
        rawSteps={data.dayDej.rawSteps}
        netSteps={data.dayDej.netSteps}
        deductedSportSteps={data.dayDej.deductedSportSteps}
      />

      <QuickIntakeBar
        date={data.selectedDate}
        toolbarExtra={
          <>
            <FavoritesSheet date={data.selectedDate} favorites={data.favorites} />
            <AiMealDialog date={data.selectedDate} />
          </>
        }
      />

      <PeriWorkoutCard plan={data.periWorkout} />

      <IntakeEntriesList entries={data.dayEntries} />

      <div className="pt-2 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          Courbe d&apos;apports &amp; Tendances
        </p>
        <NutritionWeekView
          weekElapsedDays={data.weekElapsedDays}
          trend28d={data.trend28d}
          redsRadar={data.redsRadar}
        />
      </div>
    </div>
  );
}
