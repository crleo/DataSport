"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { dailyWellness, injuryLogs } from "@/db/schema";
import { todayIso } from "@/lib/date";
import { injuryFormSchema, type InjuryStatus } from "@/lib/schemas/injury";
import { wellnessFormSchema } from "@/lib/schemas/workout";

export async function upsertWellnessAction(
  input: unknown
): Promise<{ ok: boolean; message: string }> {
  const parsed = wellnessFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Check-in invalide.",
    };
  }
  const d = parsed.data;
  const now = new Date().toISOString();

  await db
    .insert(dailyWellness)
    .values({
      date: d.date,
      sleepDurationMin: d.sleepDurationMin ?? null,
      sleepQuality: d.sleepQuality ?? null,
      restingHr: d.restingHr ?? null,
      hrvMs: d.hrvMs ?? null,
      energy: d.energy ?? null,
      soreness: d.soreness ?? null,
      weightKg: d.weightKg ?? null,
      rawSteps: d.rawSteps ?? null,
      notes: d.notes?.trim() || null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: dailyWellness.date,
      set: {
        sleepDurationMin: d.sleepDurationMin ?? null,
        sleepQuality: d.sleepQuality ?? null,
        restingHr: d.restingHr ?? null,
        hrvMs: d.hrvMs ?? null,
        energy: d.energy ?? null,
        soreness: d.soreness ?? null,
        weightKg: d.weightKg ?? null,
        rawSteps: d.rawSteps ?? null,
        notes: d.notes?.trim() || null,
        updatedAt: now,
      },
    })
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/profile");
  revalidatePath("/nutrition");
  revalidatePath("/analytics");
  return { ok: true, message: "Check-in enregistré." };
}

export async function createInjuryLogAction(
  input: unknown
): Promise<{ ok: boolean; message: string; id?: string }> {
  const parsed = injuryFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Saisie douleur invalide.",
    };
  }
  const d = parsed.data;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await db
    .insert(injuryLogs)
    .values({
      id,
      date: d.date,
      bodyPart: d.bodyPart,
      side: d.side,
      severity: d.severity,
      status: d.status,
      notes: d.notes?.trim() || null,
      resolvedDate: d.status === "resolved" ? d.date : null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  revalidatePath("/");
  revalidatePath("/analytics");
  revalidatePath("/calendar");
  return { ok: true, message: "Gêne / douleur enregistrée.", id };
}

export async function updateInjuryStatusAction(
  id: string,
  status: InjuryStatus
): Promise<{ ok: boolean; message: string }> {
  const now = new Date().toISOString();
  await db
    .update(injuryLogs)
    .set({
      status,
      resolvedDate: status === "resolved" ? todayIso() : null,
      updatedAt: now,
    })
    .where(eq(injuryLogs.id, id))
    .run();

  revalidatePath("/");
  revalidatePath("/analytics");
  revalidatePath("/calendar");
  return {
    ok: true,
    message: status === "resolved" ? "Marquée comme résolue." : "Statut mis à jour.",
  };
}

export async function deleteInjuryLogAction(
  id: string
): Promise<{ ok: boolean; message: string }> {
  await db.delete(injuryLogs).where(eq(injuryLogs.id, id)).run();
  revalidatePath("/");
  revalidatePath("/analytics");
  revalidatePath("/calendar");
  return { ok: true, message: "Entrée supprimée." };
}
