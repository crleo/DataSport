"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { planBlocks, planWorkouts, trainingPlans, workouts } from "@/db/schema";
import { SPORT_VALUES } from "@/lib/schemas/settings";
import { workoutStepsArraySchema } from "@/lib/schemas/workout";
import { getOrCreateProfile, getThresholdHistory } from "@/db/queries/settings";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import { estimateWorkoutFromSteps } from "@/lib/physiology/metrics";

const createPlanSchema = z.object({
  name: z.string().min(2).max(120),
  sport: z.enum(SPORT_VALUES),
  goalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(1000).optional().nullable(),
});

export async function createTrainingPlanAction(input: unknown) {
  const parsed = createPlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Données de plan invalides." };
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db
    .insert(trainingPlans)
    .values({
      id,
      name: parsed.data.name.trim(),
      sport: parsed.data.sport,
      goalDate: parsed.data.goalDate,
      status: "standby",
      notes: parsed.data.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    })
    .run();
  revalidatePath("/plans");
  return { ok: true, message: "Plan créé.", id };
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
      structureJson: d.structure && d.structure.length > 0 ? JSON.stringify(d.structure) : null,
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

/** Validates a training plan and pushes all unpushed plan_workouts into the main calendar. */
export async function validatePlanToCalendarAction(planId: string) {
  const list = await db
    .select()
    .from(planWorkouts)
    .where(eq(planWorkouts.planId, planId))
    .all();

  const now = new Date().toISOString();
  let pushed = 0;

  for (const pw of list) {
    if (pw.pushedWorkoutId) continue;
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
    pushed++;
  }

  await db
    .update(trainingPlans)
    .set({ status: "validated", updatedAt: now })
    .where(eq(trainingPlans.id, planId))
    .run();

  revalidatePath("/plans");
  revalidatePath("/");
  revalidatePath("/analytics");
  return {
    ok: true,
    message:
      pushed > 0
        ? `Plan validé : ${pushed} séance(s) poussée(s) dans le calendrier.`
        : "Plan validé (toutes les séances étaient déjà dans le calendrier).",
  };
}
