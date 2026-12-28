"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { weeklyTargets, workouts } from "@/db/schema";
import { getWeekDates } from "@/lib/date";
import { SPORT_VALUES } from "@/lib/schemas/settings";
import { workoutStepsArraySchema } from "@/lib/schemas/workout";

const addTargetSchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sport: z.enum(SPORT_VALUES),
  title: z.string().min(1).max(140),
  plannedDurationMin: z.coerce.number().int().min(5).max(600).optional().nullable(),
  plannedTss: z.coerce.number().min(5).max(500).optional().nullable(),
  notes: z.string().max(600).optional().nullable(),
  structure: workoutStepsArraySchema.optional().nullable(),
});

export async function addWeeklyTargetAction(input: unknown) {
  const parsed = addTargetSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Séance hebdo invalide." };
  }
  const d = parsed.data;
  const weekStart = getWeekDates(d.weekStart)[0];
  const now = new Date().toISOString();

  await db
    .insert(weeklyTargets)
    .values({
      id: crypto.randomUUID(),
      weekStart,
      sport: d.sport,
      title: d.title.trim(),
      notes: d.notes?.trim() || null,
      plannedDurationSec: d.plannedDurationMin ? d.plannedDurationMin * 60 : null,
      plannedTss:
        d.plannedTss ??
        (d.plannedDurationMin ? Math.round(d.plannedDurationMin * 0.85) : null),
      structureJson:
        d.structure && d.structure.length > 0 ? JSON.stringify(d.structure) : null,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Objectif ajouté à la semaine." };
}

export async function deleteWeeklyTargetAction(id: string) {
  await db.delete(weeklyTargets).where(eq(weeklyTargets.id, id)).run();
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function linkWorkoutToTargetAction(targetId: string, workoutId: string) {
  const now = new Date().toISOString();
  await db
    .update(weeklyTargets)
    .set({
      status: "completed",
      matchedWorkoutId: workoutId,
      updatedAt: now,
    })
    .where(eq(weeklyTargets.id, targetId))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Séance associée et validée." };
}

export async function unlinkTargetAction(targetId: string) {
  const now = new Date().toISOString();
  await db
    .update(weeklyTargets)
    .set({
      status: "pending",
      matchedWorkoutId: null,
      updatedAt: now,
    })
    .where(eq(weeklyTargets.id, targetId))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function dismissTargetSuggestionAction(targetId: string, workoutId: string) {
  const row = await db
    .select()
    .from(weeklyTargets)
    .where(eq(weeklyTargets.id, targetId))
    .get();
  if (!row) return { ok: false };

  let dismissed: string[] = [];
  if (row.dismissedWorkoutIdsJson) {
    try {
      const parsed = JSON.parse(row.dismissedWorkoutIdsJson);
      if (Array.isArray(parsed)) dismissed = parsed;
    } catch {
      dismissed = [];
    }
  }
  if (!dismissed.includes(workoutId)) {
    dismissed.push(workoutId);
  }

  await db
    .update(weeklyTargets)
    .set({
      dismissedWorkoutIdsJson: JSON.stringify(dismissed),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(weeklyTargets.id, targetId))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true };
}

export async function toggleTargetCompletedManualAction(targetId: string) {
  const row = await db
    .select()
    .from(weeklyTargets)
    .where(eq(weeklyTargets.id, targetId))
    .get();
  if (!row) return { ok: false };

  const nextStatus = row.status === "completed" ? "pending" : "completed";
  await db
    .update(weeklyTargets)
    .set({
      status: nextStatus,
      matchedWorkoutId: nextStatus === "pending" ? null : row.matchedWorkoutId,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(weeklyTargets.id, targetId))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true };
}

/** Moves a flexible weekly target onto a specific calendar day as a planned workout. */
export async function assignTargetToDayAction(targetId: string, date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, message: "Date invalide." };
  }
  const row = await db
    .select()
    .from(weeklyTargets)
    .where(eq(weeklyTargets.id, targetId))
    .get();
  if (!row) return { ok: false, message: "Objectif introuvable." };

  const now = new Date().toISOString();
  await db
    .insert(workouts)
    .values({
      id: crypto.randomUUID(),
      date,
      sport: row.sport,
      status: "planned",
      title: row.title,
      notes: row.notes,
      plannedDurationSec: row.plannedDurationSec,
      plannedDistanceM: row.plannedDistanceM,
      plannedTss: row.plannedTss,
      structureJson: row.structureJson,
      source: "manual",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  await db.delete(weeklyTargets).where(eq(weeklyTargets.id, targetId)).run();
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: `Séance placée le ${date}.` };
}

const applyAdaptedSchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessions: z.array(
    z.object({
      sport: z.enum(SPORT_VALUES),
      title: z.string().min(1).max(140),
      plannedDurationMin: z.coerce.number().int().min(10).max(400),
      plannedTss: z.coerce.number().min(5).max(450),
      notes: z.string().max(500).optional(),
      structure: workoutStepsArraySchema.optional(),
    })
  ),
});

/** Replaces pending targets for a week with the user-accepted Gemini proposal, preserving completed ones. */
export async function applyAdaptedWeekTargetsAction(input: unknown) {
  const parsed = applyAdaptedSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Proposition d'adaptation invalide." };
  }
  const weekStart = getWeekDates(parsed.data.weekStart)[0];
  const now = new Date().toISOString();

  await db
    .delete(weeklyTargets)
    .where(
      and(
        eq(weeklyTargets.weekStart, weekStart),
        eq(weeklyTargets.status, "pending")
      )
    )
    .run();

  for (const s of parsed.data.sessions) {
    await db
      .insert(weeklyTargets)
      .values({
        id: crypto.randomUUID(),
        weekStart,
        sport: s.sport,
        title: s.title.trim(),
        notes: s.notes?.trim() || null,
        plannedDurationSec: s.plannedDurationMin * 60,
        plannedTss: Math.round(s.plannedTss),
        structureJson:
          s.structure && s.structure.length > 0 ? JSON.stringify(s.structure) : null,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  revalidatePath("/");
  revalidatePath("/calendar");
  return {
    ok: true,
    message: `Semaine adaptée : ${parsed.data.sessions.length} séance(s) à faire.`,
  };
}
