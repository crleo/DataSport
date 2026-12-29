"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  athleteProfile,
  planBlocks,
  planWorkouts,
  trainingPlans,
  weeklyTargets,
  workouts,
} from "@/db/schema";
import { getWeekDates } from "@/lib/date";
import { SPORT_VALUES } from "@/lib/schemas/settings";
import { workoutStepsArraySchema } from "@/lib/schemas/workout";
import { getOrCreateProfile, getThresholdHistory } from "@/db/queries/settings";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import { estimateWorkoutFromSteps } from "@/lib/physiology/metrics";

const createPlanSchema = z.object({
  name: z.string().min(2).max(120),
  sport: z.enum(SPORT_VALUES),
  goalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  distanceKm: z.coerce.number().min(0.5).max(1000).optional().nullable(),
  elevationGainM: z.coerce.number().min(0).max(20000).optional().nullable(),
  location: z.string().max(120).optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
  setAsPrimaryGoal: z.boolean().optional(),
});

async function maybeUpdatePrimaryGoal(params: {
  enabled?: boolean;
  name: string;
  goalDate: string;
  sport: (typeof SPORT_VALUES)[number];
}) {
  if (!params.enabled) return;
  await getOrCreateProfile();
  await db
    .update(athleteProfile)
    .set({
      goalName: params.name.trim(),
      goalDate: params.goalDate,
      goalSport: params.sport,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(athleteProfile.id, 1))
    .run();
}

export async function createTrainingPlanAction(input: unknown) {
  const parsed = createPlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Données de plan invalides." };
  }
  const d = parsed.data;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db
    .insert(trainingPlans)
    .values({
      id,
      name: d.name.trim(),
      sport: d.sport,
      goalDate: d.goalDate,
      distanceKm: d.distanceKm ?? null,
      elevationGainM: d.elevationGainM ?? null,
      location: d.location?.trim() || null,
      status: "standby",
      notes: d.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  await maybeUpdatePrimaryGoal({
    enabled: d.setAsPrimaryGoal,
    name: d.name,
    goalDate: d.goalDate,
    sport: d.sport,
  });

  revalidatePath("/plans");
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Plan créé.", id };
}

const saveGeneratedDraftSchema = z.object({
  planName: z.string().min(2).max(140),
  sport: z.enum(SPORT_VALUES),
  goalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  distanceKm: z.coerce.number().min(0.5).max(1000).optional().nullable(),
  elevationGainM: z.coerce.number().min(0).max(20000).optional().nullable(),
  location: z.string().max(120).optional().nullable(),
  summary: z.string().max(1000).optional().nullable(),
  isFlexible: z.boolean().default(true),
  setAsPrimaryGoal: z.boolean().optional(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
  blocks: z.array(
    z.object({
      name: z.string().min(1).max(100),
      phase: z.enum(["base", "build", "specific", "taper", "recovery"]),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      targetWeeklyTss: z.coerce.number().int().min(50).max(1500),
    })
  ),
  sessions: z.array(
    z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      sport: z.enum(SPORT_VALUES),
      title: z.string().min(1).max(140),
      plannedDurationMin: z.coerce.number().int().min(5).max(600),
      plannedTss: z.coerce.number().min(5).max(600),
      notes: z.string().max(600).optional().nullable(),
      purposeCategory: z.string().max(40).optional().nullable(),
      purposeExplanation: z.string().max(600).optional().nullable(),
      structure: workoutStepsArraySchema.optional().nullable(),
    })
  ),
});

/** Saves a user-reviewed/edited draft plan as a standby training plan. */
export async function saveGeneratedPlanDraftAction(input: unknown) {
  const parsed = saveGeneratedDraftSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Brouillon de plan invalide." };
  }
  const d = parsed.data;
  const planId = crypto.randomUUID();
  const now = new Date().toISOString();

  await db
    .insert(trainingPlans)
    .values({
      id: planId,
      name: d.planName.trim(),
      sport: d.sport,
      goalDate: d.goalDate,
      distanceKm: d.distanceKm ?? null,
      elevationGainM: d.elevationGainM ?? null,
      location: d.location?.trim() || null,
      status: "standby",
      notes: d.summary?.trim() || null,
      metadataJson: d.metadata ? JSON.stringify(d.metadata) : null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const blockEntries: Array<{ id: string; startDate: string; endDate: string }> = [];
  for (let i = 0; i < d.blocks.length; i++) {
    const b = d.blocks[i];
    const blockId = crypto.randomUUID();
    blockEntries.push({ id: blockId, startDate: b.startDate, endDate: b.endDate });
    await db
      .insert(planBlocks)
      .values({
        id: blockId,
        planId,
        name: b.name.trim(),
        phase: b.phase,
        startDate: b.startDate,
        endDate: b.endDate,
        targetWeeklyTss: b.targetWeeklyTss,
        orderIndex: i,
      })
      .run();
  }

  for (const s of d.sessions) {
    const matchingBlock = blockEntries.find(
      (b) => s.date >= b.startDate && s.date <= b.endDate
    );
    await db
      .insert(planWorkouts)
      .values({
        id: crypto.randomUUID(),
        planId,
        blockId: matchingBlock?.id ?? null,
        date: s.date,
        sport: s.sport,
        title: s.title.trim(),
        notes: s.notes?.trim() || null,
        plannedDurationSec: s.plannedDurationMin * 60,
        plannedDistanceM: null,
        plannedTss: Math.round(s.plannedTss),
        structureJson:
          s.structure && s.structure.length > 0 ? JSON.stringify(s.structure) : null,
        purposeCategory: s.purposeCategory ?? null,
        purposeExplanation: s.purposeExplanation?.trim() || null,
        isFlexible: d.isFlexible,
      })
      .run();
  }

  await maybeUpdatePrimaryGoal({
    enabled: d.setAsPrimaryGoal,
    name: d.planName,
    goalDate: d.goalDate,
    sport: d.sport,
  });

  revalidatePath("/plans");
  revalidatePath("/");
  revalidatePath("/calendar");
  return {
    ok: true,
    id: planId,
    message: `Plan brouillon enregistré (${d.sessions.length} séances).`,
  };
}

export async function updatePlanStatusAction(
  planId: string,
  status: "standby" | "validated" | "archived"
) {
  await db
    .update(trainingPlans)
    .set({ status, updatedAt: new Date().toISOString() })
    .where(eq(trainingPlans.id, planId))
    .run();
  revalidatePath("/plans");
  return { ok: true };
}

export async function deleteTrainingPlanAction(planId: string) {
  await db.delete(trainingPlans).where(eq(trainingPlans.id, planId)).run();
  revalidatePath("/plans");
  return { ok: true };
}

const addBlockSchema = z.object({
  planId: z.string().min(1),
  name: z.string().min(1).max(100),
  phase: z.enum(["base", "build", "specific", "taper", "recovery"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetWeeklyTss: z.coerce.number().int().min(50).max(1500),
});

export async function addPlanBlockAction(input: unknown) {
  const parsed = addBlockSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Bloc invalide." };
  const existing = await db
    .select()
    .from(planBlocks)
    .where(eq(planBlocks.planId, parsed.data.planId))
    .all();

  await db
    .insert(planBlocks)
    .values({
      id: crypto.randomUUID(),
      planId: parsed.data.planId,
      name: parsed.data.name.trim(),
      phase: parsed.data.phase,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      targetWeeklyTss: parsed.data.targetWeeklyTss,
      orderIndex: existing.length,
    })
    .run();
  revalidatePath("/plans");
  return { ok: true, message: "Bloc ajouté." };
}

export async function deletePlanBlockAction(blockId: string) {
  await db.delete(planBlocks).where(eq(planBlocks.id, blockId)).run();
  revalidatePath("/plans");
  return { ok: true };
}

const addPlanWorkoutSchema = z.object({
  planId: z.string().min(1),
  blockId: z.string().optional().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sport: z.enum(SPORT_VALUES),
  title: z.string().min(1).max(140),
  plannedDurationMin: z.coerce.number().int().min(5).max(720),
  plannedTss: z.coerce.number().min(5).max(600).optional(),
  structure: workoutStepsArraySchema.optional().nullable(),
  notes: z.string().max(600).optional().nullable(),
  isFlexible: z.boolean().default(true),
});

export async function addPlanWorkoutAction(input: unknown) {
  const parsed = addPlanWorkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Séance de plan invalide." };
  const d = parsed.data;
  const [profile, history] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
  ]);
  const thresholds = resolveThresholdsAtDate(d.date, history, profile);
  const est =
    d.structure && d.structure.length > 0
      ? estimateWorkoutFromSteps(d.structure, d.sport, thresholds)
      : null;

  await db
    .insert(planWorkouts)
    .values({
      id: crypto.randomUUID(),
      planId: d.planId,
      blockId: d.blockId || null,
      date: d.date,
      sport: d.sport,
      title: d.title.trim(),
      notes: d.notes?.trim() || null,
      plannedDurationSec: est?.durationSec ?? d.plannedDurationMin * 60,
      plannedDistanceM: est?.distanceM ?? null,
      plannedTss: d.plannedTss ?? est?.tss ?? Math.round(d.plannedDurationMin * 0.9),
      structureJson:
        d.structure && d.structure.length > 0 ? JSON.stringify(d.structure) : null,
      isFlexible: d.isFlexible,
    })
    .run();

  revalidatePath("/plans");
  return { ok: true, message: "Séance ajoutée au plan." };
}

export async function deletePlanWorkoutAction(id: string) {
  await db.delete(planWorkouts).where(eq(planWorkouts.id, id)).run();
  revalidatePath("/plans");
  return { ok: true };
}

/**
 * Validates a training plan and pushes all unpushed plan_workouts:
 * - Flexible sessions -> weekly_targets (weekly batch without imposed day)
 * - Fixed-day sessions -> workouts (planned on pw.date)
 */
export async function validatePlanToCalendarAction(planId: string) {
  const list = await db
    .select()
    .from(planWorkouts)
    .where(eq(planWorkouts.planId, planId))
    .all();

  const now = new Date().toISOString();
  let pushedFlexible = 0;
  let pushedFixed = 0;

  for (const pw of list) {
    if (pw.pushedWorkoutId) continue;

    if (pw.isFlexible) {
      const targetId = crypto.randomUUID();
      const weekStart = getWeekDates(pw.date)[0];
      await db
        .insert(weeklyTargets)
        .values({
          id: targetId,
          weekStart,
          planId,
          planWorkoutId: pw.id,
          sport: pw.sport,
          title: pw.title,
          notes: pw.notes,
          plannedDurationSec: pw.plannedDurationSec,
          plannedDistanceM: pw.plannedDistanceM,
          plannedTss: pw.plannedTss,
          structureJson: pw.structureJson,
          status: "pending",
          createdAt: now,
          updatedAt: now,
        })
        .run();

      await db
        .update(planWorkouts)
        .set({ pushedWorkoutId: targetId })
        .where(eq(planWorkouts.id, pw.id))
        .run();
      pushedFlexible++;
    } else {
      const workoutId = crypto.randomUUID();
      await db
        .insert(workouts)
        .values({
          id: workoutId,
          date: pw.date,
          sport: pw.sport,
          status: "planned",
          title: pw.title,
          notes: pw.notes,
          plannedDurationSec: pw.plannedDurationSec,
          plannedDistanceM: pw.plannedDistanceM,
          plannedTss: pw.plannedTss,
          structureJson: pw.structureJson,
          source: "manual",
          createdAt: now,
          updatedAt: now,
        })
        .run();

      await db
        .update(planWorkouts)
        .set({ pushedWorkoutId: workoutId })
        .where(eq(planWorkouts.id, pw.id))
        .run();
      pushedFixed++;
    }
  }

  await db
    .update(trainingPlans)
    .set({ status: "validated", updatedAt: now })
    .where(eq(trainingPlans.id, planId))
    .run();

  revalidatePath("/plans");
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/analytics");

  const total = pushedFlexible + pushedFixed;
  return {
    ok: true,
    message:
      total > 0
        ? `Plan validé : ${pushedFlexible} lot(s) flexible(s) + ${pushedFixed} séance(s) datée(s).`
        : "Plan validé (toutes les séances étaient déjà poussées).",
  };
}
