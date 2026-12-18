import { eq } from "drizzle-orm";
import { db } from "@/db";
import { oauthTokens, workouts } from "@/db/schema";
import { roundTo } from "@/lib/utils";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import { mapRawSport, type ParsedActivity } from "./types";
import { ingestParsedActivity, type ImportOutcome } from "./pipeline";

const STRAVA_API = "https://www.strava.com/api/v3";

export interface StravaWebhookSubscription {
  id: number;
  callback_url: string;
  created_at?: string;
  updated_at?: string;
}

export function resolveRequestOrigin(request: Request): string {
  const envUrl =
    process.env.APP_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "";
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
    return envUrl.replace(/\/+$/, "");
  }
  if (host) {
    const proto =
      forwardedProto || (request.url.startsWith("https://") ? "https" : "http");
    return `${proto}://${host}`;
  }
  return (envUrl || new URL(request.url).origin || "http://localhost:3000").replace(/\/+$/, "");
}

export function getStravaConfig(requestOrigin?: string) {
  const clientId = process.env.STRAVA_CLIENT_ID?.trim() ?? "";
  const clientSecret = process.env.STRAVA_CLIENT_SECRET?.trim() ?? "";
  const envBase =
    process.env.APP_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "";
  const baseUrl = (
    requestOrigin ||
    envBase ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
  const webhookCallbackUrl =
    process.env.STRAVA_WEBHOOK_CALLBACK_URL?.trim() ||
    `${baseUrl}/api/integrations/strava/webhook`;
  return {
    clientId,
    clientSecret,
    redirectUri: `${baseUrl}/api/integrations/strava/callback`,
    verifyToken: process.env.STRAVA_WEBHOOK_VERIFY_TOKEN?.trim() || "datasport-strava-verify",
    webhookCallbackUrl,
  };
}

export async function getConnectedStravaAthleteId(): Promise<string | null> {
  const row = await db
    .select({ athleteExternalId: oauthTokens.athleteExternalId })
    .from(oauthTokens)
    .where(eq(oauthTokens.provider, "strava"))
    .get();
  return row?.athleteExternalId ?? null;
}

export async function exchangeStravaCode(code: string) {
  const cfg = getStravaConfig();
  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      code,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`Strava token exchange failed (${res.status})`);
  const data = await res.json();

  await db
    .insert(oauthTokens)
    .values({
      provider: "strava",
      athleteExternalId: data.athlete?.id ? String(data.athlete.id) : null,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Number(data.expires_at),
      scope: "read,activity:read_all",
      updatedAt: new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: oauthTokens.provider,
      set: {
        athleteExternalId: data.athlete?.id ? String(data.athlete.id) : null,
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: Number(data.expires_at),
        updatedAt: new Date().toISOString(),
      },
    })
    .run();
}

export async function getValidStravaAccessToken(): Promise<string> {
  const tokenRow = await db
    .select()
    .from(oauthTokens)
    .where(eq(oauthTokens.provider, "strava"))
    .get();
  if (!tokenRow) throw new Error("Strava non connecté.");

  const nowSec = Math.floor(Date.now() / 1000);
  if (tokenRow.expiresAt > nowSec + 120) {
    return tokenRow.accessToken;
  }

  const cfg = getStravaConfig();
  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      grant_type: "refresh_token",
      refresh_token: tokenRow.refreshToken,
    }),
  });
  if (!res.ok) throw new Error(`Strava refresh failed (${res.status})`);
  const refreshed = await res.json();

  await db
    .update(oauthTokens)
    .set({
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token,
      expiresAt: Number(refreshed.expires_at),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(oauthTokens.provider, "strava"))
    .run();

  return refreshed.access_token;
}

async function fetchStravaStreams(
  activityId: string,
  accessToken: string
): Promise<WorkoutStreamsData | null> {
  const keys = "time,heartrate,watts,velocity_smooth,altitude,cadence";
  const res = await fetch(
    `${STRAVA_API}/activities/${activityId}/streams?keys=${keys}&key_by_type=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const t: number[] = data?.time?.data ?? [];
  if (t.length < 2) return null;

  const speed: Array<number | null> = data?.velocity_smooth?.data ?? [];
  const pace = speed.map((v) =>
    typeof v === "number" && v > 0.5 ? roundTo(1000 / v, 1) : null
  );

  return {
    t,
    hr: data?.heartrate?.data ?? undefined,
    power: data?.watts?.data ?? undefined,
    speed: speed.length ? speed : undefined,
    pace: pace.length ? pace : undefined,
    elev: data?.altitude?.data ?? undefined,
    cadence: data?.cadence?.data ?? undefined,
  };
}

export async function importStravaActivityById(
  activityId: string
): Promise<ImportOutcome> {
  const accessToken = await getValidStravaAccessToken();
  const res = await fetch(`${STRAVA_API}/activities/${activityId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const msg = `Strava API erreur ${res.status} pour l'activité ${activityId}.`;
    return { ok: false, status: "error", message: msg, error: msg };
  }
  const a = await res.json();
  const streams = await fetchStravaStreams(activityId, accessToken);

  const startLocal = String(a.start_date_local ?? a.start_date ?? new Date().toISOString());
  const date = startLocal.slice(0, 10);
  const parsed: ParsedActivity = {
    sport: mapRawSport(a.sport_type ?? a.type),
    date,
    startedAt: a.start_date ? String(a.start_date) : null,
    title: String(a.name ?? "Activité Strava"),
    durationSec: Math.round(Number(a.elapsed_time || a.moving_time || 0)),
    movingDurationSec: Math.round(Number(a.moving_time || 0)) || null,
    distanceM: Number(a.distance) > 0 ? roundTo(Number(a.distance), 1) : null,
    elevationGainM:
      Number(a.total_elevation_gain) > 0 ? roundTo(Number(a.total_elevation_gain), 1) : null,
    avgHr: Number(a.average_heartrate) > 0 ? Number(a.average_heartrate) : null,
    maxHr: Number(a.max_heartrate) > 0 ? Number(a.max_heartrate) : null,
    avgPowerW: Number(a.average_watts) > 0 ? Number(a.average_watts) : null,
    workKj: Number(a.kilojoules) > 0 ? roundTo(Number(a.kilojoules), 1) : null,
    avgCadence: Number(a.average_cadence) > 0 ? Number(a.average_cadence) : null,
    caloriesKcal: Number(a.calories) > 0 ? Number(a.calories) : null,
    streams,
  };

  return ingestParsedActivity(parsed, {
    source: "strava",
    externalId: `strava:${activityId}`,
  });
}

/**
 * Handles a Strava webhook `update` event: updates title/sport if already imported,
 * otherwise imports the activity if it was not yet in DataSport.
 */
export async function handleStravaActivityUpdate(
  activityId: string,
  updates?: { title?: string; type?: string }
): Promise<ImportOutcome> {
  const externalId = `strava:${activityId}`;
  const existing = await db
    .select()
    .from(workouts)
    .where(eq(workouts.externalId, externalId))
    .get();

  if (!existing) {
    return importStravaActivityById(activityId);
  }

  const patch: Partial<typeof workouts.$inferInsert> = {
    updatedAt: new Date().toISOString(),
  };
  if (updates?.title && updates.title.trim()) {
    patch.title = updates.title.trim();
  }
  if (updates?.type) {
    patch.sport = mapRawSport(updates.type);
  }

  await db.update(workouts).set(patch).where(eq(workouts.id, existing.id)).run();
  return {
    ok: true,
    status: "merged",
    message: `Séance « ${patch.title ?? existing.title} » mise à jour depuis Strava.`,
    workoutId: existing.id,
  };
}

export async function syncRecentStravaActivities(days = 14) {
  const accessToken = await getValidStravaAccessToken();
  const after = Math.floor(Date.now() / 1000) - days * 86400;
  const res = await fetch(
    `${STRAVA_API}/athlete/activities?after=${after}&per_page=30`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) throw new Error(`Strava sync list failed (${res.status})`);
  const list = (await res.json()) as Array<{ id: number }>;

  let imported = 0;
  let merged = 0;
  let duplicates = 0;
  for (const item of list) {
    const out = await importStravaActivityById(String(item.id));
    if (out.status === "imported") imported++;
    else if (out.status === "merged") merged++;
    else if (out.status === "duplicate") duplicates++;
  }
  return { total: list.length, imported, merged, duplicates };
}

/** Lists the active Strava push_subscription (Strava allows at most 1 per app). */
export async function getStravaWebhookSubscription(): Promise<StravaWebhookSubscription | null> {
  const cfg = getStravaConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    throw new Error("STRAVA_CLIENT_ID et STRAVA_CLIENT_SECRET requis dans .env.");
  }
  const url = `${STRAVA_API}/push_subscriptions?client_id=${encodeURIComponent(cfg.clientId)}&client_secret=${encodeURIComponent(cfg.clientSecret)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Strava GET push_subscriptions (${res.status}): ${body}`);
  }
  const list = (await res.json()) as StravaWebhookSubscription[];
  return list[0] ?? null;
}

/** Registers a Strava push_subscription pointing at the public HTTPS callback URL. */
export async function createStravaWebhookSubscription(
  callbackUrlOverride?: string
): Promise<StravaWebhookSubscription> {
  const cfg = getStravaConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    throw new Error("STRAVA_CLIENT_ID et STRAVA_CLIENT_SECRET requis dans .env.");
  }
  const callbackUrl = callbackUrlOverride?.trim() || cfg.webhookCallbackUrl;
  if (!callbackUrl.startsWith("https://")) {
    throw new Error(
      "L'URL de callback Strava doit être en HTTPS public (ex. https://<machine>.<tailnet>.ts.net/api/integrations/strava/webhook)."
    );
  }

  const form = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    callback_url: callbackUrl,
    verify_token: cfg.verifyToken,
  });

  const res = await fetch(`${STRAVA_API}/push_subscriptions`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  const data = await res.json();
  if (!res.ok) {
    const detail = data?.errors?.[0]?.code ?? data?.message ?? JSON.stringify(data);
    throw new Error(`Échec création webhook Strava (${res.status}) : ${detail}`);
  }
  return { id: Number(data.id), callback_url: callbackUrl };
}

/** Deletes an existing Strava push_subscription by ID. */
export async function deleteStravaWebhookSubscription(subscriptionId: number): Promise<void> {
  const cfg = getStravaConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    throw new Error("STRAVA_CLIENT_ID et STRAVA_CLIENT_SECRET requis dans .env.");
  }
  const url = `${STRAVA_API}/push_subscriptions/${subscriptionId}?client_id=${encodeURIComponent(cfg.clientId)}&client_secret=${encodeURIComponent(cfg.clientSecret)}`;
  const res = await fetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 404) {
    const body = await res.text();
    throw new Error(`Échec suppression webhook Strava (${res.status}): ${body}`);
  }
}
