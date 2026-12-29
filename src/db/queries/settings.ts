import { desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import {
  athleteProfile,
  dailyWellness,
  oauthTokens,
  thresholdHistory,
  workouts,
  type AthleteProfileRow,
  type ThresholdHistoryRow,
} from "@/db/schema";
import type { ActivityPerfSummary } from "@/lib/physiology/performance-estimator";

/** Ensures singleton athlete_profile (id = 1) exists and returns it. */
export async function getOrCreateProfile(): Promise<AthleteProfileRow> {
  const existing = await db
    .select()
    .from(athleteProfile)
    .where(eq(athleteProfile.id, 1))
    .get();

  if (existing) return existing;

  await db
    .insert(athleteProfile)
    .values({ id: 1 })
    .onConflictDoNothing()
    .run();

  const created = await db
    .select()
    .from(athleteProfile)
    .where(eq(athleteProfile.id, 1))
    .get();

  if (!created) {
    throw new Error("Impossible d'initialiser athlete_profile.");
  }
  return created;
}

export async function getThresholdHistory(): Promise<ThresholdHistoryRow[]> {
  return db
    .select()
    .from(thresholdHistory)
    .orderBy(desc(thresholdHistory.effectiveDate))
    .all();
}

export interface EstimatorActivityBundle {
  activities: ActivityPerfSummary[];
  latestRestingHr: number | null;
}

/** Loads completed workouts & latest resting HR for automatic threshold/race-time estimation. */
export async function getEstimatorActivityBundle(): Promise<EstimatorActivityBundle> {
  const [rows, wellnessRow] = await Promise.all([
    db
      .select({
        id: workouts.id,
        date: workouts.date,
        sport: workouts.sport,
        title: workouts.title,
        durationSec: workouts.durationSec,
        distanceM: workouts.distanceM,
        avgPaceSecKm: workouts.avgPaceSecKm,
        avgPowerW: workouts.avgPowerW,
        normalizedPowerW: workouts.normalizedPowerW,
        avgHr: workouts.avgHr,
        maxHr: workouts.maxHr,
      })
      .from(workouts)
      .where(eq(workouts.status, "completed"))
      .orderBy(desc(workouts.date))
      .all(),
    db
      .select({ restingHr: dailyWellness.restingHr })
      .from(dailyWellness)
      .where(isNotNull(dailyWellness.restingHr))
      .orderBy(desc(dailyWellness.date))
      .limit(1)
      .get(),
  ]);

  return {
    activities: rows,
    latestRestingHr: wellnessRow?.restingHr ?? null,
  };
}

export async function getIntegrationsStatus() {
  const [strava, profile] = await Promise.all([
    db
      .select()
      .from(oauthTokens)
      .where(eq(oauthTokens.provider, "strava"))
      .get(),
    getOrCreateProfile(),
  ]);

  const hasEnvKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasDbKey = Boolean(profile.geminiApiKeyOverride?.trim());

  const openaiBaseUrl =
    profile.openaiBaseUrl?.trim() ||
    process.env.OPENAI_BASE_URL?.trim() ||
    "https://api.groq.com/openai/v1";
  const openaiModel =
    profile.openaiModel?.trim() ||
    process.env.OPENAI_MODEL?.trim() ||
    "llama-3.3-70b-versatile";
  const hasOpenaiKey = Boolean(
    profile.openaiApiKeyOverride?.trim() || process.env.OPENAI_API_KEY?.trim()
  );
  const isLocalOllama = /localhost|127\.0\.0\.1|host\.docker\.internal|ollama/i.test(
    openaiBaseUrl
  );

  return {
    stravaConfigured: Boolean(
      process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET
    ),
    stravaConnected: Boolean(strava),
    stravaAthleteId: strava?.athleteExternalId ?? null,
    stravaExpiresAt: strava?.expiresAt ?? null,
    aiProvider: (profile.aiProvider ?? "gemini") as "gemini" | "openai_compat",
    geminiConfigured: hasEnvKey || hasDbKey,
    geminiKeySource: hasDbKey
      ? ("settings" as const)
      : hasEnvKey
        ? ("env" as const)
        : ("none" as const),
    geminiModel:
      profile.geminiModelOverride?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      "gemini-3.5-flash-lite",
    openaiBaseUrl,
    openaiModel,
    openaiConfigured: hasOpenaiKey || isLocalOllama,
    importKeyConfigured: Boolean(process.env.IMPORT_API_KEY),
    appBaseUrl: process.env.APP_BASE_URL ?? "http://localhost:3000",
    stravaWebhookCallbackUrl:
      process.env.STRAVA_WEBHOOK_CALLBACK_URL?.trim() || "",
  };
}
