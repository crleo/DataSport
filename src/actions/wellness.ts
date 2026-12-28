"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { dailyWellness } from "@/db/schema";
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
