import { asc, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import {
  planBlocks,
  planWorkouts,
  trainingPlans,
  workouts,
  type PlanBlockRow,
  type PlanWorkoutRow,
  type TrainingPlanRow,
} from "@/db/schema";
import { addDays, diffDays, todayIso } from "@/lib/date";
import { computePmcSeries, type PmcPoint } from "@/lib/physiology/analytics";

export interface PlansPageData {
  today: string;
  plans: TrainingPlanRow[];
  activePlan: TrainingPlanRow | null;
  blocks: PlanBlockRow[];
  planWorkouts: PlanWorkoutRow[];
  pmcProjection: PmcPoint[];
}

export async function getPlansPageData(planIdParam?: string): Promise<PlansPageData> {
  const today = todayIso();
  const plans = await db
    .select()
    .from(trainingPlans)
    .orderBy(desc(trainingPlans.updatedAt))
    .all();

  const activePlan =
    (planIdParam ? plans.find((p) => p.id === planIdParam) : null) ??
    plans.find((p) => p.status !== "archived") ??
    plans[0] ??
    null;

  if (!activePlan) {
    return {
      today,
      plans,
      activePlan: null,
      blocks: [],
      planWorkouts: [],
      pmcProjection: [],
    };
  }

  const [blocks, pWorkouts, recentRealWorkouts] = await Promise.all([
    db
      .select()
      .from(planBlocks)
      .where(eq(planBlocks.planId, activePlan.id))
      .orderBy(asc(planBlocks.orderIndex), asc(planBlocks.startDate))
      .all(),
    db
      .select()
      .from(planWorkouts)
      .where(eq(planWorkouts.planId, activePlan.id))
      .orderBy(asc(planWorkouts.date))
      .all(),
    db
      .select()
      .from(workouts)
      .where(gte(workouts.date, addDays(today, -90)))
      .all(),
  ]);

  // Simulate PMC combining realized workouts + this plan's planned workouts up to goalDate
  const simulated = [
    ...recentRealWorkouts.filter((w) => w.status === "completed"),
    ...pWorkouts.map((pw) => ({
      id: pw.id,
      date: pw.date,
      startedAt: null,
      sport: pw.sport,
      status: "planned" as const,
      title: pw.title,
      notes: pw.notes,
      plannedDurationSec: pw.plannedDurationSec,
      plannedDistanceM: pw.plannedDistanceM,
      plannedElevationM: null,
      plannedTss: pw.plannedTss ?? 55,
      structureJson: pw.structureJson,
      durationSec: null,
      movingDurationSec: null,
      distanceM: null,
      elevationGainM: null,
      avgHr: null,
      maxHr: null,
      avgPowerW: null,
      normalizedPowerW: null,
      workKj: null,
      avgPaceSecKm: null,
      ngpSecKm: null,
      avgCadence: null,
      tss: null,
      intensityFactor: null,
      trimp: null,
      rpe: null,
      srpe: null,
      caloriesKcal: null,
      strengthSetsJson: null,
      analyticsVersion: 0,
      analyticsJson: null,
      source: "manual" as const,
      externalId: null,
      fileHash: null,
      createdAt: pw.date,
      updatedAt: pw.date,
    })),
  ];

  const daysToGoal = Math.min(120, Math.max(14, diffDays(today, activePlan.goalDate)));
  const pmc = computePmcSeries({
    workouts: simulated,
    today,
    historyDays: 28,
    projectionDays: daysToGoal,
  });

  return {
    today,
    plans,
    activePlan,
    blocks,
    planWorkouts: pWorkouts,
    pmcProjection: pmc.series,
  };
}
