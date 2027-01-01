import { eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { oauthTokens, workouts, workoutStreams } from "@/db/schema";
import { addDays, todayIso } from "@/lib/date";
import { roundTo } from "@/lib/utils";
import type { WorkoutLapData, WorkoutStreamsData } from "@/lib/schemas/workout";
import {
  normalizeRunCadenceSpm,
  normalizeRunCadenceStreamSpm,
} from "@/lib/physiology/biomechanics";
import { mapRawSport, type ParsedActivity } from "./types";
import { ingestParsedActivity, type ImportOutcome } from "./pipeline";

const STRAVA_API = "https://www.strava.com/api/v3";

export class StravaRateLimitError extends Error {
  constructor(message = "Limite de requêtes API Strava (429) atteinte.") {
    super(message);
    this.name = "StravaRateLimitError";
  }
}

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
  const keys = "time,heartrate,watts,velocity_smooth,altitude,cadence,latlng";
  const res = await fetch(
    `${STRAVA_API}/activities/${activityId}/streams?keys=${keys}&key_by_type=true`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (res.status === 429) throw new StravaRateLimitError();
  if (!res.ok) return null;
  const data = await res.json();
  const t: number[] = data?.time?.data ?? [];
  if (t.length < 2) return null;

  const speed: Array<number | null> = data?.velocity_smooth?.data ?? [];
  const pace = speed.map((v) =>
    typeof v === "number" && v > 0.5 ? roundTo(1000 / v, 1) : null
  );

  const rawLatLng: Array<[number, number] | null> = data?.latlng?.data ?? [];
  const hasGps = rawLatLng.length === t.length && rawLatLng.some((p) => Array.isArray(p));
  const lat = hasGps
    ? rawLatLng.map((p) => (Array.isArray(p) && Number.isFinite(p[0]) ? roundTo(p[0], 5) : null))
    : undefined;
  const lon = hasGps
    ? rawLatLng.map((p) => (Array.isArray(p) && Number.isFinite(p[1]) ? roundTo(p[1], 5) : null))
    : undefined;

  return {
    t,
    hr: data?.heartrate?.data ?? undefined,
    power: data?.watts?.data ?? undefined,
    speed: speed.length ? speed : undefined,
    pace: pace.length ? pace : undefined,
    elev: data?.altitude?.data ?? undefined,
    lat,
    lon,
    cadence: data?.cadence?.data ?? undefined,
  };
}

interface StravaRawLap {
  lap_index?: number;
  elapsed_time?: number;
  moving_time?: number;
  distance?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  average_watts?: number;
  device_watts?: boolean;
  average_cadence?: number;
  total_elevation_gain?: number;
}

function mapStravaLaps(rawLaps: unknown, sport: ParsedActivity["sport"], hasRealPower: boolean): WorkoutLapData[] {
  if (!Array.isArray(rawLaps) || rawLaps.length === 0) return [];
  let cursorSec = 0;
  return (rawLaps as StravaRawLap[])
    .map((lap, idx) => {
      const dur = Math.round(Number(lap.moving_time || lap.elapsed_time || 0));
      const elapsed = Math.round(Number(lap.elapsed_time || lap.moving_time || 0));
      const dist = Number(lap.distance) > 0 ? roundTo(Number(lap.distance), 1) : null;
      const startSec = cursorSec;
      cursorSec += Math.max(0, elapsed);
      const rawCad = Number(lap.average_cadence) > 0 ? Number(lap.average_cadence) : null;
      const avgCad = sport === "run" ? normalizeRunCadenceSpm(rawCad) : rawCad != null ? roundTo(rawCad, 1) : null;
      return {
        index: Number(lap.lap_index) > 0 ? Number(lap.lap_index) : idx + 1,
        startSec,
        durationSec: dur,
        distanceM: dist,
        avgHr: Number(lap.average_heartrate) > 0 ? roundTo(Number(lap.average_heartrate), 0) : null,
        maxHr: Number(lap.max_heartrate) > 0 ? roundTo(Number(lap.max_heartrate), 0) : null,
        avgPaceSecKm: dist && dist > 30 && dur > 0 ? roundTo((dur / dist) * 1000, 1) : null,
        avgPowerW:
          (hasRealPower || lap.device_watts) && Number(lap.average_watts) > 0
            ? Math.round(Number(lap.average_watts))
            : null,
        avgCadence: avgCad,
        avgStrideLengthM: null,
        avgVerticalOscCm: null,
        avgVerticalRatioPct: null,
        avgGctMs: null,
        elevationGainM:
          Number(lap.total_elevation_gain) > 0 ? Math.round(Number(lap.total_elevation_gain)) : null,
      };
    })
    .filter((l) => l.durationSec > 0);
}

export async function importStravaActivityById(
  activityId: string,
  accessTokenOverride?: string
): Promise<ImportOutcome> {
  const accessToken = accessTokenOverride ?? (await getValidStravaAccessToken());
  const res = await fetch(`${STRAVA_API}/activities/${activityId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 429) throw new StravaRateLimitError();
  if (!res.ok) {
    const msg = `Strava API erreur ${res.status} pour l'activité ${activityId}.`;
    return { ok: false, status: "error", message: msg, error: msg };
  }
  const a = await res.json();
  const sport = mapRawSport(a.sport_type ?? a.type);
  const hasRealPower = a.device_watts === true;
  const rawStreams = await fetchStravaStreams(activityId, accessToken);
  const stravaLaps = mapStravaLaps(a.laps, sport, hasRealPower);
  // Ignore Strava estimated power streams when no physical power meter was present
  const normalizedCadence =
    rawStreams?.cadence && sport === "run"
      ? normalizeRunCadenceStreamSpm(rawStreams.cadence)
      : rawStreams?.cadence;
  const streams = rawStreams
    ? {
        ...rawStreams,
        cadence: normalizedCadence,
        power: hasRealPower ? rawStreams.power : undefined,
        ...(stravaLaps.length > 0 ? { laps: stravaLaps } : {}),
      }
    : null;

  const startLocal = String(a.start_date_local ?? a.start_date ?? new Date().toISOString());
  const date = startLocal.slice(0, 10);
  const rawAvgCad = Number(a.average_cadence) > 0 ? Number(a.average_cadence) : null;
  const avgCadence =
    sport === "run"
      ? normalizeRunCadenceSpm(rawAvgCad)
      : rawAvgCad != null
        ? roundTo(rawAvgCad, 1)
        : null;
  const parsed: ParsedActivity = {
    sport,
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
    avgPowerW:
      hasRealPower && Number(a.average_watts) > 0 ? Number(a.average_watts) : null,
    workKj:
      hasRealPower && Number(a.kilojoules) > 0
        ? roundTo(Number(a.kilojoules), 1)
        : null,
    avgCadence,
    caloriesKcal: Number(a.calories) > 0 ? Number(a.calories) : null,
    streams,
  };

  return ingestParsedActivity(parsed, {
    source: "strava",
    externalId: `strava:${activityId}`,
  });
}

/**
 * Re-fetches Strava laps + GPS/telemetry streams for an already imported Strava workout
 * so older sessions gain watch laps and GPS map coordinates in 1 click.
 */
export async function refreshStravaWorkoutStreams(workoutId: string): Promise<{
  ok: boolean;
  message: string;
  lapsCount?: number;
  hasGps?: boolean;
}> {
  const existing = await db
    .select()
    .from(workouts)
    .where(eq(workouts.id, workoutId))
    .get();
  if (!existing || !existing.externalId?.startsWith("strava:")) {
    return { ok: false, message: "Cette séance n'est pas liée à Strava." };
  }

  const activityId = existing.externalId.slice("strava:".length);
  const accessToken = await getValidStravaAccessToken();
  const res = await fetch(`${STRAVA_API}/activities/${activityId}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 429) throw new StravaRateLimitError();
  if (!res.ok) {
    return { ok: false, message: `Strava API erreur ${res.status}.` };
  }
  const a = await res.json();
  const sport = mapRawSport(a.sport_type ?? a.type);
  const hasRealPower = a.device_watts === true;
  const rawStreams = await fetchStravaStreams(activityId, accessToken);
  const stravaLaps = mapStravaLaps(a.laps, sport, hasRealPower);

  const existingStreamRow = await db
    .select()
    .from(workoutStreams)
    .where(eq(workoutStreams.workoutId, workoutId))
    .get();
  let existingStreams: WorkoutStreamsData | null = null;
  if (existingStreamRow?.streamsJson) {
    try {
      existingStreams = JSON.parse(existingStreamRow.streamsJson) as WorkoutStreamsData;
    } catch {
      existingStreams = null;
    }
  }

  const normalizedRefreshCadence =
    rawStreams?.cadence && sport === "run"
      ? normalizeRunCadenceStreamSpm(rawStreams.cadence)
      : rawStreams?.cadence;
  const mergedStreams: WorkoutStreamsData | null = rawStreams
    ? {
        ...existingStreams,
        ...rawStreams,
        cadence: normalizedRefreshCadence ?? existingStreams?.cadence,
        power: hasRealPower ? rawStreams.power : existingStreams?.power,
        laps: stravaLaps.length > 0 ? stravaLaps : existingStreams?.laps,
      }
    : existingStreams
      ? {
          ...existingStreams,
          laps: stravaLaps.length > 0 ? stravaLaps : existingStreams.laps,
        }
      : null;

  if (mergedStreams && mergedStreams.t.length > 1) {
    await db
      .insert(workoutStreams)
      .values({
        workoutId,
        sampleCount: mergedStreams.t.length,
        streamsJson: JSON.stringify(mergedStreams),
      })
      .onConflictDoUpdate({
        target: workoutStreams.workoutId,
        set: {
          sampleCount: mergedStreams.t.length,
          streamsJson: JSON.stringify(mergedStreams),
        },
      })
      .run();
  }

  const hasGps = Boolean(mergedStreams?.lat?.some((v) => v != null));
  return {
    ok: true,
    message: `Strava synchronisé : ${stravaLaps.length} tour(s)${hasGps ? " + trace GPS" : ""}.`,
    lapsCount: stravaLaps.length,
    hasGps,
  };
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

interface StravaSummaryItem {
  id: number;
  sport_type?: string;
  type?: string;
  start_date_local?: string;
  start_date?: string;
  elapsed_time?: number;
  moving_time?: number;
}

export interface StravaSyncStats {
  days: number;
  total: number;
  imported: number;
  merged: number;
  duplicates: number;
  remaining: number;
  rateLimited: boolean;
}

export async function syncRecentStravaActivities(days = 14): Promise<StravaSyncStats> {
  const safeDays = Math.min(180, Math.max(1, Math.round(days)));
  const accessToken = await getValidStravaAccessToken();
  const after = Math.floor(Date.now() / 1000) - safeDays * 86400;

  // Paginate full activity list (100 per page, up to 10 pages = 1000 activities)
  const list: StravaSummaryItem[] = [];
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(
      `${STRAVA_API}/athlete/activities?after=${after}&per_page=100&page=${page}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (res.status === 429) {
      if (list.length === 0) throw new StravaRateLimitError();
      break;
    }
    if (!res.ok) throw new Error(`Strava sync list failed (${res.status})`);
    const batch = (await res.json()) as StravaSummaryItem[];
    list.push(...batch);
    if (batch.length < 100) break;
  }

  // Pre-load existing workouts to skip duplicates BEFORE calling detail/streams (protects Strava 100 req/15min quota)
  const windowStart = addDays(todayIso(), -(safeDays + 2));
  const existing = await db
    .select({
      externalId: workouts.externalId,
      date: workouts.date,
      sport: workouts.sport,
      status: workouts.status,
      durationSec: workouts.durationSec,
    })
    .from(workouts)
    .where(gte(workouts.date, windowStart))
    .all();

  const existingExternalIds = new Set(
    existing.map((w) => w.externalId).filter((id): id is string => Boolean(id))
  );

  let imported = 0;
  let merged = 0;
  let duplicates = 0;
  let rateLimited = false;
  let processed = 0;

  for (const item of list) {
    processed++;
    const extId = `strava:${item.id}`;
    if (existingExternalIds.has(extId)) {
      duplicates++;
      continue;
    }

    const startLocal = String(item.start_date_local ?? item.start_date ?? "");
    const itemDate = startLocal.slice(0, 10);
    const itemSport = mapRawSport(item.sport_type ?? item.type);
    const itemDur = Math.round(Number(item.elapsed_time || item.moving_time || 0));

    const alreadyMatched = existing.some((ew) => {
      if (ew.status !== "completed" || ew.date !== itemDate || ew.sport !== itemSport) {
        return false;
      }
      if (ew.durationSec && itemDur > 0) {
        return Math.abs(ew.durationSec - itemDur) <= Math.max(300, itemDur * 0.15);
      }
      return false;
    });

    if (alreadyMatched) {
      duplicates++;
      continue;
    }

    try {
      const out = await importStravaActivityById(String(item.id), accessToken);
      if (out.status === "imported") {
        imported++;
        existingExternalIds.add(extId);
      } else if (out.status === "merged") {
        merged++;
        existingExternalIds.add(extId);
      } else if (out.status === "duplicate") {
        duplicates++;
      }
    } catch (err) {
      if (err instanceof StravaRateLimitError) {
        rateLimited = true;
        processed--; // current item was not processed
        break;
      }
      throw err;
    }
  }

  return {
    days: safeDays,
    total: list.length,
    imported,
    merged,
    duplicates,
    remaining: Math.max(0, list.length - processed),
    rateLimited,
  };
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
