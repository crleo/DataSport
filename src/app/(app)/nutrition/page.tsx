import { getNutritionPageData } from "@/db/queries/nutrition";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { DejSimulatorCard } from "@/components/nutrition/DejSimulatorCard";

export const dynamic = "force-dynamic";

export default async function NutritionPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; view?: string }>;
}) {
  const params = await searchParams;
  const data = await getNutritionPageData(params.date);
  const defaultView =
    params.view === "week" || params.view === "sim" ? params.view : "day";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold tracking-tight">Nutrition &amp; DEJ</h1>
        <div className="flex flex-wrap items-center gap-1.5">
          <MetActivityDialog date={data.selectedDate} />
          <DejBreakdownDrawer
            dej={data.dayDej}
            defaultTefMode={data.profile.tefMode}
          />
        </div>
      </div>

      <Tabs defaultValue={defaultView} className="w-full">
        <TabsList>
          <TabsTrigger value="day">Jour</TabsTrigger>
          <TabsTrigger value="week">Tendances &amp; RED-S</TabsTrigger>
          <TabsTrigger value="sim">Simulateur DEJ</TabsTrigger>
        </TabsList>

        <TabsContent value="day" className="space-y-4">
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
        </TabsContent>

        <TabsContent value="week">
          <NutritionWeekView
            weekElapsedDays={data.weekElapsedDays}
            trend28d={data.trend28d}
            redsRadar={data.redsRadar}
          />
        </TabsContent>

        <TabsContent value="sim">
          <DejSimulatorCard profile={data.profile} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
