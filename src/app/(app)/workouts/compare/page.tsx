import Link from "next/link";
import { ArrowLeft, GitCompareArrows } from "lucide-react";
import { getWorkoutComparePageData } from "@/db/queries/workout-compare";
import { computeCompareKpis } from "@/lib/physiology/workout-compare";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CompareSelectorBar } from "@/components/workout-compare/CompareSelectorBar";
import { CompareKpiTable } from "@/components/workout-compare/CompareKpiTable";
import { CompareOverlayChart } from "@/components/workout-compare/CompareOverlayChart";
import { CompareSplitsCard } from "@/components/workout-compare/CompareSplitsCard";

export const dynamic = "force-dynamic";

export default async function WorkoutComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const params = await searchParams;
  const data = await getWorkoutComparePageData(params.a, params.b);

  if (!data.sessionA) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-extrabold tracking-tight">Comparer 2 séances</h1>
        <Card>
          <CardContent className="p-6 text-xs text-muted-foreground">
            Aucune séance réalisée disponible pour la comparaison. Importe ou valide au moins deux séances.
          </CardContent>
        </Card>
      </div>
    );
  }

  const { sessionA, sessionB } = data;
  const kpiRows = sessionB
    ? computeCompareKpis({
        workoutA: sessionA.workout,
        analyticsA: sessionA.analytics,
        workoutB: sessionB.workout,
        analyticsB: sessionB.analytics,
      })
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <Button asChild variant="ghost" size="sm" className="h-7 px-2 -ml-2 text-muted-foreground">
            <Link href={`/workouts/${sessionA.workout.id}`}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Retour à la séance
            </Link>
          </Button>
          <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
            <GitCompareArrows className="h-5 w-5 text-[#c4b5fd]" />
            Comparaison de séances
          </h1>
        </div>
      </div>

      <CompareSelectorBar
        workoutA={sessionA.workout}
        workoutB={sessionB?.workout ?? null}
        suggestions={data.suggestions}
        sameSportOptions={data.sameSportOptions}
        allOptions={data.recentCompleted}
      />

      {!sessionB ? (
        <Card>
          <CardContent className="p-6 text-xs text-muted-foreground text-center">
            Sélectionne une deuxième séance ci-dessus pour afficher le comparatif KPIs, les courbes superposées et les splits.
          </CardContent>
        </Card>
      ) : (
        <>
          <CompareKpiTable
            titleA={sessionA.workout.title}
            dateA={sessionA.workout.date}
            titleB={sessionB.workout.title}
            dateB={sessionB.workout.date}
            rows={kpiRows}
          />
          <CompareOverlayChart
            sport={sessionA.workout.sport}
            labelA={`${sessionA.workout.date} ${sessionA.workout.title.slice(0, 18)}`}
            labelB={`${sessionB.workout.date} ${sessionB.workout.title.slice(0, 18)}`}
            streamsA={sessionA.streams}
            streamsB={sessionB.streams}
          />
          <CompareSplitsCard
            splitsA={sessionA.autoSplits}
            splitsB={sessionB.autoSplits}
            sport={sessionA.workout.sport}
          />
        </>
      )}
    </div>
  );
}
