"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  athleteProfile,
  dailyMetActivities,
  dailyNutrition,
  dailyWellness,
  nutritionEntries,
  nutritionFavorites,
} from "@/db/schema";
import {
  dailyMetActivityFormSchema,
  dailyNutritionOverridesSchema,
  nutritionEntryFormSchema,
  nutritionFavoriteFormSchema,
} from "@/lib/schemas/nutrition";

async function ensureDailyNutritionRow(date: string) {
  await db
    .insert(dailyNutrition)
    .values({ date })
    .onConflictDoNothing()
    .run();
}

export async function addNutritionEntryAction(input: unknown) {
  const parsed = nutritionEntryFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Apport invalide." };
  }
  const d = parsed.data;
  await ensureDailyNutritionRow(d.date);

  await db
    .insert(nutritionEntries)
    .values({
      id: crypto.randomUUID(),
      date: d.date,
      label: d.label.trim(),
      entryType: d.entryType,
      source: d.source,
      proteinG: d.entryType === "macros" ? d.proteinG : 0,
      carbsMealG: d.entryType === "macros" ? d.carbsMealG : 0,
      carbsEffortG:
        d.entryType === "effort_carbs" || d.entryType === "macros"
          ? d.carbsEffortG
          : 0,
      fatG: d.entryType === "macros" ? d.fatG : 0,
      directKcal: d.entryType === "direct_kcal" ? d.directKcal : 0,
      compositionNote: d.compositionNote?.trim() || null,
    })
    .run();

  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Apport ajouté." };
}

export async function deleteNutritionEntryAction(id: string) {
  await db.delete(nutritionEntries).where(eq(nutritionEntries.id, id)).run();
  revalidatePath("/nutrition");
  return { ok: true, message: "Apport supprimé." };
}

export async function addFavoriteAction(input: unknown) {
  const parsed = nutritionFavoriteFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Favori invalide." };
  }
  const d = parsed.data;
  await db
    .insert(nutritionFavorites)
    .values({
      id: crypto.randomUUID(),
      name: d.name.trim(),
      entryType: d.entryType,
      proteinG: d.proteinG,
      carbsMealG: d.carbsMealG,
      carbsEffortG: d.carbsEffortG,
      fatG: d.fatG,
      directKcal: d.directKcal,
    })
    .run();
  revalidatePath("/nutrition");
  return { ok: true, message: "Favori enregistré." };
}

export async function applyFavoriteToDateAction(favoriteId: string, date: string) {
  const fav = await db
    .select()
    .from(nutritionFavorites)
    .where(eq(nutritionFavorites.id, favoriteId))
    .get();
  if (!fav) return { ok: false, message: "Favori introuvable." };

  await ensureDailyNutritionRow(date);
  await db
    .insert(nutritionEntries)
    .values({
      id: crypto.randomUUID(),
      date,
      label: fav.name,
      entryType: fav.entryType,
      source: "favorite",
      proteinG: fav.proteinG,
      carbsMealG: fav.carbsMealG,
      carbsEffortG: fav.carbsEffortG,
      fatG: fav.fatG,
      directKcal: fav.directKcal,
    })
    .run();

  await db
    .update(nutritionFavorites)
    .set({ usageCount: sql`${nutritionFavorites.usageCount} + 1` })
    .where(eq(nutritionFavorites.id, favoriteId))
    .run();

  revalidatePath("/nutrition");
  return { ok: true, message: `« ${fav.name} » ajouté.` };
}

export async function deleteFavoriteAction(id: string) {
  await db.delete(nutritionFavorites).where(eq(nutritionFavorites.id, id)).run();
  revalidatePath("/nutrition");
  return { ok: true, message: "Favori supprimé." };
}

export async function addMetActivityAction(input: unknown) {
  const parsed = dailyMetActivityFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Activité invalide." };
  }
  const d = parsed.data;
  await ensureDailyNutritionRow(d.date);
  await db
    .insert(dailyMetActivities)
    .values({
      id: crypto.randomUUID(),
      date: d.date,
      compendiumCode: d.compendiumCode ?? null,
      label: d.label.trim(),
      category: d.category,
      met: d.met,
      durationMin: d.durationMin,
      isAmbulatory: d.isAmbulatory,
    })
    .run();

  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Activité MET ajoutée." };
}

export async function deleteMetActivityAction(id: string) {
  await db.delete(dailyMetActivities).where(eq(dailyMetActivities.id, id)).run();
  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Activité MET supprimée." };
}

export async function updateDailyNutritionOverridesAction(input: unknown) {
  const parsed = dailyNutritionOverridesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Overrides invalides." };
  }
  const d = parsed.data;
  await db
    .insert(dailyNutrition)
    .values({
      date: d.date,
      tefModeOverride: d.tefModeOverride ?? null,
      kcalOffsetOverride: d.kcalOffsetOverride ?? null,
      autoDeductStepsOverride: d.autoDeductStepsOverride ?? null,
      notes: d.notes ?? null,
      updatedAt: new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: dailyNutrition.date,
      set: {
        tefModeOverride: d.tefModeOverride ?? null,
        kcalOffsetOverride: d.kcalOffsetOverride ?? null,
        autoDeductStepsOverride: d.autoDeductStepsOverride ?? null,
        notes: d.notes ?? null,
        updatedAt: new Date().toISOString(),
      },
    })
    .run();

  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Options DEJ du jour enregistrées." };
}

export async function setTefModeAction(
  date: string,
  mode: "fixed_point" | "real_intake"
) {
  if (mode !== "fixed_point" && mode !== "real_intake") {
    return { ok: false, message: "Mode TEF invalide." };
  }
  const now = new Date().toISOString();
  await Promise.all([
    db
      .insert(dailyNutrition)
      .values({ date, tefModeOverride: mode, updatedAt: now })
      .onConflictDoUpdate({
        target: dailyNutrition.date,
        set: { tefModeOverride: mode, updatedAt: now },
      })
      .run(),
    db
      .update(athleteProfile)
      .set({ tefMode: mode, updatedAt: now })
      .where(eq(athleteProfile.id, 1))
      .run(),
  ]);

  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/settings");
  return { ok: true };
}

export async function updateDailyRawStepsAction(date: string, rawSteps: number) {
  const safeSteps = Math.max(0, Math.min(150000, Math.round(rawSteps)));
  await db
    .insert(dailyWellness)
    .values({
      date,
      rawSteps: safeSteps,
      updatedAt: new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: dailyWellness.date,
      set: {
        rawSteps: safeSteps,
        updatedAt: new Date().toISOString(),
      },
    })
    .run();

  revalidatePath("/nutrition");
  revalidatePath("/");
  revalidatePath("/calendar");
  return { ok: true, message: "Pas du jour mis à jour." };
}
