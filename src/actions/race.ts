"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { racePlans } from "@/db/schema";
import { getOrCreateProfile } from "@/db/queries/settings";
import { buildGpxRacePlan } from "@/lib/race/gpx-race-planner";
import { addNutritionEntryAction } from "./nutrition";

const createRacePlanSchema = z.object({
  name: z.string().min(2).max(140),
  sport: z.enum(["run", "bike"]),
  raceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetTier: z.enum(["comfort", "realistic", "ambitious"]),
  pacingStrategy: z.enum(["even_effort", "negative_split", "conservative_finish"]),
  carbsGPerHour: z.coerce.number().int().min(20).max(120),
  hydrationMlPerHour: z.coerce.number().int().min(250).max(1200),
  gpxXml: z.string().min(40, "Fichier GPX requis."),
});

export async function createRacePlanAction(input: unknown) {
  const parsed = createRacePlanSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Paramètres GPX invalides." };
  }
  const d = parsed.data;
  try {
    const profile = await getOrCreateProfile();
    const computed = buildGpxRacePlan({
      gpxXml: d.gpxXml,
      sport: d.sport,
      targetTier: d.targetTier,
      pacingStrategy: d.pacingStrategy,
      carbsGPerHour: d.carbsGPerHour,
      hydrationMlPerHour: d.hydrationMlPerHour,
      profile,
    });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await db
      .insert(racePlans)
      .values({
        id,
        name: d.name.trim(),
        sport: d.sport,
        raceDate: d.raceDate,
        distanceM: computed.distanceM,
        elevationGainM: computed.elevationGainM,
        elevationLossM: computed.elevationLossM,
        targetTier: d.targetTier,
        targetTimeSec: computed.targetTimeSec,
        pacingStrategy: d.pacingStrategy,
        carbsGPerHour: d.carbsGPerHour,
        hydrationMlPerHour: d.hydrationMlPerHour,
        profilePointsJson: JSON.stringify(computed.profilePoints),
        splitsJson: JSON.stringify(computed.splits),
        nutritionPlanJson: JSON.stringify(computed.nutritionPlan),
        createdAt: now,
        updatedAt: now,
      })
      .run();

    revalidatePath("/race");
    return { ok: true, message: "Plan de course GPX généré.", id };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Erreur d'analyse GPX.",
    };
  }
}

export async function deleteRacePlanAction(id: string) {
  await db.delete(racePlans).where(eq(racePlans.id, id)).run();
  revalidatePath("/race");
  return { ok: true };
}

/** Sends the race plan's total intra-race carbs into /nutrition on raceDate as effort_carbs. */
export async function pushRaceNutritionToDayAction(racePlanId: string) {
  const plan = await db
    .select()
    .from(racePlans)
    .where(eq(racePlans.id, racePlanId))
    .get();
  if (!plan) return { ok: false, message: "Plan de course introuvable." };

  const nutri = JSON.parse(plan.nutritionPlanJson) as { totalCarbsG: number };
  return addNutritionEntryAction({
    date: plan.raceDate,
    label: `Ravitaillement course : ${plan.name}`,
    entryType: "effort_carbs",
    source: "manual",
    proteinG: 0,
    carbsMealG: 0,
    carbsEffortG: nutri.totalCarbsG,
    fatG: 0,
    directKcal: 0,
    compositionNote: `${plan.carbsGPerHour} g/h · ${plan.hydrationMlPerHour} ml/h`,
  });
}
