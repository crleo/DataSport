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
import { addDays, diffDays, getWeekDates, todayIso } from "@/lib/date";
import { computePmcSeries, type PmcPoint } from "@/lib/physiology/analytics";
import { getOrCreateProfile } from "@/db/queries/settings";
import {
  PHASE_OBJECTIVES,
  computeWeeklyMetrics,
} from "@/lib/training/periodization";
import { buildFullAthleteZoneText } from "@/lib/training/workout-library";
import type {
  AthleteHistoryCalibration,
  PlanMetadataSnapshot,
  PlanPhase,
  RichPlanDraft,
  RichPlanSession,
  SessionPurpose,
  WeeklyPlanMetric,
} from "@/lib/training/plan-types";
import type { WorkoutStep } from "@/lib/schemas/workout";
import { roundTo } from "@/lib/utils";

export interface PlansPageData {
  today: string;
  plans: TrainingPlanRow[];
  activePlan: TrainingPlanRow | null;
  blocks: PlanBlockRow[];
  planWorkouts: PlanWorkoutRow[];
  pmcProjection: PmcPoint[];
  activePlanMetrics: WeeklyPlanMetric[];
  activePlanMetadata: PlanMetadataSnapshot | null;
  calibration: AthleteHistoryCalibration;
}

function parseMetadata(raw: string | null | undefined): PlanMetadataSnapshot | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PlanMetadataSnapshot;
  } catch {
    return null;
  }
}

function parseSteps(raw: string | null | undefined): WorkoutStep[] | undefined {
  if (!raw) return undefined;
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as WorkoutStep[]) : undefined;
  } catch {
    return undefined;
  }
}

/** Builds a unified RichPlanDraft from a saved DB plan (used for UI charts + PDF/XLSX exports). */
export async function loadSavedPlanAsRichDraft(
  planId: string
): Promise<RichPlanDraft | null> {
  const [plan, blocks, pWorkouts, profile] = await Promise.all([
    db.select().from(trainingPlans).where(eq(trainingPlans.id, planId)).get(),
    db
      .select()
      .from(planBlocks)
      .where(eq(planBlocks.planId, planId))
      .orderBy(asc(planBlocks.orderIndex), asc(planBlocks.startDate))
      .all(),
    db
      .select()
      .from(planWorkouts)
      .where(eq(planWorkouts.planId, planId))
      .orderBy(asc(planWorkouts.date))
      .all(),
    getOrCreateProfile(),
  ]);

  if (!plan) return null;
  const savedMeta = parseMetadata(plan.metadataJson);

  const sessions: RichPlanSession[] = pWorkouts.map((pw) => ({
    id: pw.id,
    weekStart: getWeekDates(pw.date)[0],
    date: pw.date,
    sport: pw.sport,
    title: pw.title,
    plannedDurationMin: Math.round((pw.plannedDurationSec ?? 2700) / 60),
    plannedTss: Math.round(pw.plannedTss ?? 45),
    notes: pw.notes ?? undefined,
    structure: parseSteps(pw.structureJson),
    purposeCategory: (pw.purposeCategory as SessionPurpose | null) ?? "aerobic",
    purposeExplanation:
      pw.purposeExplanation ??
      pw.notes ??
      "Séance d'entraînement structurée intégrée à la progression du plan.",
  }));

  const weekStarts = Array.from(new Set(sessions.map((s) => s.weekStart))).sort();
  const startMonday =
    weekStarts[0] ?? blocks[0]?.startDate ?? getWeekDates(todayIso())[0];
  const lastDate =
    weekStarts[weekStarts.length - 1] ?? blocks[blocks.length - 1]?.endDate ?? plan.goalDate;
  const totalWeeks = Math.max(
    1,
    weekStarts.length || Math.ceil(Math.max(7, diffDays(startMonday, lastDate)) / 7)
  );

  const richBlocks = blocks.map((b) => ({
    name: b.name,
    phase: b.phase,
    startDate: b.startDate,
    endDate: b.endDate,
    targetWeeklyTss: b.targetWeeklyTss,
    objectiveText: PHASE_OBJECTIVES[b.phase],
  }));

  const phases: PlanPhase[] = Array.from({ length: totalWeeks }, (_, w) => {
    const ws = addDays(startMonday, w * 7);
    const blk = richBlocks.find((b) => ws >= b.startDate && ws <= b.endDate);
    return blk?.phase ?? "build";
  });

  const weeklyMetrics =
    savedMeta?.weeklyMetrics && savedMeta.weeklyMetrics.length > 0
      ? savedMeta.weeklyMetrics
      : computeWeeklyMetrics({
          totalWeeks,
          startMonday,
          phases,
          blocks: richBlocks,
          sessions,
        });

  const zoneText =
    savedMeta?.zoneReferenceText ??
    buildFullAthleteZoneText({
      runLt1PaceSec: profile.runLt1PaceSec,
      runLt2PaceSec: profile.runLt2PaceSec,
      bikeLt1Watts: profile.bikeLt1Watts,
      bikeLt2Watts: profile.bikeLt2Watts,
      swimCssSec100m: profile.swimCssSec100m,
    });

  return {
    summary: plan.notes ?? `Plan d'entraînement ${plan.name}`,
    planName: plan.name,
    sport: plan.sport,
    goalDate: plan.goalDate,
    distanceKm: plan.distanceKm,
    elevationGainM: plan.elevationGainM,
    location: plan.location,
    isFlexible: pWorkouts[0]?.isFlexible ?? true,
    metadata: savedMeta ?? {
      disciplineMode: plan.sport === "other" ? "triathlon" : plan.sport === "bike" ? "bike" : "run_trail",
      triathlonFormat: null,
      method: "polarized",
      volumeFocus: "balanced",
      maxHoursPerWeek: Math.max(...weeklyMetrics.map((m) => m.totalHours), 6),
      totalWeeks,
      allowDoubleDay: false,
      planObjectiveText:
        plan.notes ?? `Préparation ${plan.name} jusqu'au ${plan.goalDate}.`,
      methodologyExplanation:
        "Plan structuré par blocs progressifs calibrés sur les seuils 3 zones de l'athlète.",
      calibrationSummary: "Plan enregistré.",
      zoneReferenceText: zoneText,
      weeklyMetrics,
    },
    blocks: richBlocks,
    sessions,
  };
}

export async function getPlansPageData(planIdParam?: string): Promise<PlansPageData> {
  const today = todayIso();
  const [plans, recentRealWorkouts] = await Promise.all([
    db
      .select()
      .from(trainingPlans)
      .orderBy(desc(trainingPlans.updatedAt))
      .all(),
    db
      .select()
      .from(workouts)
      .where(gte(workouts.date, addDays(today, -90)))
      .all(),
  ]);

  const completed = recentRealWorkouts.filter((w) => w.status === "completed");
  const last28d = completed.filter((w) => w.date >= addDays(today, -28));
  const basePmc = computePmcSeries({
    workouts: completed,
    today,
    historyDays: 42,
    projectionDays: 0,
  });
  const latestPmc = basePmc.series[basePmc.series.length - 1];

  const calibration: AthleteHistoryCalibration = {
    currentCtl: roundTo(latestPmc?.ctl ?? 30, 1),
    currentAtl: roundTo(latestPmc?.atl ?? 30, 1),
    recentWeeklyHours: roundTo(
      last28d.reduce((acc, w) => acc + (w.durationSec ?? 0), 0) / 3600 / 4,
      1
    ),
    recentWeeklyTss: Math.round(
      last28d.reduce((acc, w) => acc + (w.tss ?? 0), 0) / 4
    ),
    workoutsLast28d: last28d.length,
  };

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
      activePlanMetrics: [],
      activePlanMetadata: null,
      calibration,
    };
  }

  const [blocks, pWorkouts, rich] = await Promise.all([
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
    loadSavedPlanAsRichDraft(activePlan.id),
  ]);

  const simulated = [
    ...completed,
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

  const daysToGoal = Math.min(168, Math.max(14, diffDays(today, activePlan.goalDate)));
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
    activePlanMetrics: rich?.metadata.weeklyMetrics ?? [],
    activePlanMetadata: rich?.metadata ?? null,
    calibration,
  };
}
