"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { athleteProfile, oauthTokens, thresholdHistory } from "@/db/schema";
import {
  dejConstantsOverrideSchema,
  dejSettingsFormSchema,
  profileFormSchema,
  thresholdsFormSchema,
} from "@/lib/schemas/settings";
import { getOrCreateProfile } from "@/db/queries/settings";

export type ActionResult = { ok: boolean; message: string };

export async function saveProfileAction(input: unknown): Promise<ActionResult> {
  const parsed = profileFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Données invalides." };
  }
  await getOrCreateProfile();
  const d = parsed.data;
  await db
    .update(athleteProfile)
    .set({
      birthDate: d.birthDate,
      sex: d.sex,
      heightCm: d.heightCm,
      weightKg: d.weightKg,
      goalName: d.goalName?.trim() || null,
      goalDate: d.goalDate?.trim() || null,
      goalSport: d.goalSport || null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(athleteProfile.id, 1))
    .run();

  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/profile");
  revalidatePath("/nutrition");
  revalidatePath("/settings");
  return { ok: true, message: "Profil et objectif enregistrés." };
}

export async function saveThresholdsAction(input: unknown): Promise<ActionResult> {
  const parsed = thresholdsFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Seuils invalides." };
  }
  const d = parsed.data;
  if (d.runLt1Hr >= d.runLt2Hr) {
    return { ok: false, message: "FC LT1 course doit être inférieure à FC LT2." };
  }
  if (d.runLt1PaceSec <= d.runLt2PaceSec) {
    return { ok: false, message: "Allure LT1 (sec/km) doit être plus lente que LT2." };
  }
  if (d.bikeLt1Watts >= d.bikeLt2Watts) {
    return { ok: false, message: "Puissance LT1 vélo doit être inférieure à LT2 (FTP)." };
  }

  await getOrCreateProfile();

  await db
    .update(athleteProfile)
    .set({
      runLt1Hr: d.runLt1Hr,
      runLt2Hr: d.runLt2Hr,
      runLt1PaceSec: d.runLt1PaceSec,
      runLt2PaceSec: d.runLt2PaceSec,
      vdot: d.vdot,
      bikeLt1Hr: d.bikeLt1Hr,
      bikeLt2Hr: d.bikeLt2Hr,
      bikeLt1Watts: d.bikeLt1Watts,
      bikeLt2Watts: d.bikeLt2Watts,
      swimCssSec100m: d.swimCssSec100m,
      restingHr: d.restingHr,
      maxHr: d.maxHr,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(athleteProfile.id, 1))
    .run();

  // Upsert historical threshold snapshot for effectiveDate
  await db
    .insert(thresholdHistory)
    .values({
      effectiveDate: d.effectiveDate,
      runLt1Hr: d.runLt1Hr,
      runLt2Hr: d.runLt2Hr,
      runLt1PaceSec: d.runLt1PaceSec,
      runLt2PaceSec: d.runLt2PaceSec,
      bikeLt1Hr: d.bikeLt1Hr,
      bikeLt2Hr: d.bikeLt2Hr,
      bikeLt1Watts: d.bikeLt1Watts,
      bikeLt2Watts: d.bikeLt2Watts,
      swimCssSec100m: d.swimCssSec100m,
      restingHr: d.restingHr,
      maxHr: d.maxHr,
      note: d.note?.trim() || null,
    })
    .onConflictDoUpdate({
      target: thresholdHistory.effectiveDate,
      set: {
        runLt1Hr: d.runLt1Hr,
        runLt2Hr: d.runLt2Hr,
        runLt1PaceSec: d.runLt1PaceSec,
        runLt2PaceSec: d.runLt2PaceSec,
        bikeLt1Hr: d.bikeLt1Hr,
        bikeLt2Hr: d.bikeLt2Hr,
        bikeLt1Watts: d.bikeLt1Watts,
        bikeLt2Watts: d.bikeLt2Watts,
        swimCssSec100m: d.swimCssSec100m,
        restingHr: d.restingHr,
        maxHr: d.maxHr,
        note: d.note?.trim() || null,
      },
    })
    .run();

  revalidatePath("/settings");
  revalidatePath("/analytics");
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/profile");
  return { ok: true, message: "Seuils 3 zones enregistrés et historisés." };
}

export async function deleteThresholdHistoryAction(id: number): Promise<ActionResult> {
  await db.delete(thresholdHistory).where(eq(thresholdHistory.id, id)).run();
  revalidatePath("/settings");
  revalidatePath("/analytics");
  return { ok: true, message: "Snapshot de seuils supprimé." };
}

export async function saveDejSettingsAction(input: unknown): Promise<ActionResult> {
  const parsed = dejSettingsFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Paramètres DEJ invalides." };
  }
  const d = parsed.data;
  let validatedOverrides: string | null = null;
  if (d.dejConstantsJson && d.dejConstantsJson.trim()) {
    try {
      const obj = JSON.parse(d.dejConstantsJson);
      const check = dejConstantsOverrideSchema.safeParse(obj);
      if (!check.success) {
        return { ok: false, message: "Constantes DEJ JSON invalides." };
      }
      validatedOverrides = JSON.stringify(check.data);
    } catch {
      return { ok: false, message: "JSON des constantes DEJ mal formé." };
    }
  }

  await getOrCreateProfile();
  await db
    .update(athleteProfile)
    .set({
      postureFactor: d.postureFactor,
      cyclingEfficiency: d.cyclingEfficiency,
      tefMode: d.tefMode,
      targetProtGKg: d.targetProtGKg,
      minFatGKg: d.minFatGKg,
      minFatDejPct: d.minFatDejPct,
      kcalOffset: d.kcalOffset,
      autoDeductSportSteps: d.autoDeductSportSteps,
      dejConstantsJson: validatedOverrides,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(athleteProfile.id, 1))
    .run();

  revalidatePath("/nutrition");
  revalidatePath("/settings");
  revalidatePath("/");
  revalidatePath("/calendar");
  revalidatePath("/profile");
  return { ok: true, message: "Paramètres Nutrition & DEJ v4.1 enregistrés." };
}

export async function disconnectStravaAction(): Promise<ActionResult> {
  await db.delete(oauthTokens).where(eq(oauthTokens.provider, "strava")).run();
  revalidatePath("/settings");
  return { ok: true, message: "Strava déconnecté." };
}

const MODEL_ID_REGEX = /^[a-zA-Z0-9._:/-]{2,100}$/;

export async function saveGeminiSettingsAction(input: {
  apiKey?: string;
  clearApiKey?: boolean;
  model: string;
}): Promise<ActionResult> {
  const model = input.model.trim();
  if (!MODEL_ID_REGEX.test(model)) {
    return { ok: false, message: "Identifiant de modèle Gemini invalide." };
  }
  await getOrCreateProfile();
  const patch: Partial<typeof athleteProfile.$inferInsert> = {
    aiProvider: "gemini",
    geminiModelOverride: model,
    updatedAt: new Date().toISOString(),
  };
  if (input.clearApiKey) {
    patch.geminiApiKeyOverride = null;
  } else if (input.apiKey && input.apiKey.trim()) {
    patch.geminiApiKeyOverride = input.apiKey.trim();
  }

  await db
    .update(athleteProfile)
    .set(patch)
    .where(eq(athleteProfile.id, 1))
    .run();

  revalidatePath("/settings");
  revalidatePath("/coach");
  revalidatePath("/nutrition");
  revalidatePath("/plans");
  return { ok: true, message: "Configuration Gemini enregistrée." };
}

export async function saveAiProviderSettingsAction(input: {
  aiProvider: "gemini" | "openai_compat";
  geminiModel?: string;
  geminiApiKey?: string;
  clearGeminiApiKey?: boolean;
  openaiBaseUrl?: string;
  openaiModel?: string;
  openaiApiKey?: string;
  clearOpenaiApiKey?: boolean;
}): Promise<ActionResult> {
  if (input.aiProvider !== "gemini" && input.aiProvider !== "openai_compat") {
    return { ok: false, message: "Fournisseur IA inconnu." };
  }

  const gModel = input.geminiModel?.trim();
  if (gModel && !MODEL_ID_REGEX.test(gModel)) {
    return { ok: false, message: "Identifiant de modèle Gemini invalide." };
  }
  const oModel = input.openaiModel?.trim();
  if (oModel && !MODEL_ID_REGEX.test(oModel)) {
    return { ok: false, message: "Identifiant de modèle OpenAI-compatible invalide." };
  }
  const oBaseUrl = input.openaiBaseUrl?.trim().replace(/\/+$/, "");
  if (oBaseUrl && !/^https?:\/\/.+/i.test(oBaseUrl)) {
    return { ok: false, message: "URL de base invalide (doit commencer par http:// ou https://)." };
  }

  await getOrCreateProfile();
  const patch: Partial<typeof athleteProfile.$inferInsert> = {
    aiProvider: input.aiProvider,
    updatedAt: new Date().toISOString(),
  };
  if (gModel) patch.geminiModelOverride = gModel;
  if (input.clearGeminiApiKey) patch.geminiApiKeyOverride = null;
  else if (input.geminiApiKey?.trim()) patch.geminiApiKeyOverride = input.geminiApiKey.trim();

  if (oBaseUrl) patch.openaiBaseUrl = oBaseUrl;
  if (oModel) patch.openaiModel = oModel;
  if (input.clearOpenaiApiKey) patch.openaiApiKeyOverride = null;
  else if (input.openaiApiKey?.trim()) patch.openaiApiKeyOverride = input.openaiApiKey.trim();

  await db
    .update(athleteProfile)
    .set(patch)
    .where(eq(athleteProfile.id, 1))
    .run();

  revalidatePath("/settings");
  revalidatePath("/coach");
  revalidatePath("/nutrition");
  revalidatePath("/plans");
  return {
    ok: true,
    message:
      input.aiProvider === "openai_compat"
        ? "Connecteur OpenAI-compatible enregistré."
        : "Configuration Gemini enregistrée.",
  };
}
