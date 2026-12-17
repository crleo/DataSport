import crypto from "node:crypto";
import { after, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  getConnectedStravaAthleteId,
  getStravaConfig,
  handleStravaActivityUpdate,
  importStravaActivityById,
} from "@/lib/import/strava";

export const dynamic = "force-dynamic";

function timingSafeMatch(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Strava webhook subscription verification challenge (must respond < 2s with hub.challenge). */
export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token") ?? "";
  const challenge = searchParams.get("hub.challenge");
  const cfg = getStravaConfig();

  if (mode === "subscribe" && challenge && timingSafeMatch(token, cfg.verifyToken)) {
    return NextResponse.json({ "hub.challenge": challenge });
  }
  return NextResponse.json({ ok: false, message: "Verify token invalide." }, { status: 403 });
}

interface StravaWebhookEvent {
  object_type?: string;
  aspect_type?: "create" | "update" | "delete";
  object_id?: number | string;
  owner_id?: number | string;
  updates?: { title?: string; type?: string };
}

/**
 * Strava real-time webhook event receiver:
 * - Verifies `owner_id` matches the connected Strava athlete (rejects forged events).
 * - Responds 200 OK immediately (< 10ms) and processes import/update asynchronously via `after()`
 *   to satisfy Strava's strict 2-second timeout.
 * - Preserves workouts on `delete` (anti-loss policy).
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const event = (await request.json()) as StravaWebhookEvent;

    if (event?.object_type !== "activity" || !event.object_id) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    // Never delete DataSport workouts on Strava delete (anti-loss safety)
    if (event.aspect_type === "delete") {
      return NextResponse.json({ ok: true, preserved: true });
    }

    // Verify owner_id against connected Strava athlete
    const connectedAthleteId = await getConnectedStravaAthleteId();
    if (
      !connectedAthleteId ||
      (event.owner_id != null && String(event.owner_id) !== connectedAthleteId)
    ) {
      return NextResponse.json({ ok: true, ignored: "owner_mismatch" });
    }

    const activityId = String(event.object_id);
    const aspect = event.aspect_type;
    const updates = event.updates;

    after(async () => {
      try {
        if (aspect === "create") {
          await importStravaActivityById(activityId);
        } else if (aspect === "update") {
          await handleStravaActivityUpdate(activityId, updates);
        }
        revalidatePath("/");
        revalidatePath("/analytics");
        revalidatePath("/nutrition");
      } catch (err) {
        console.error("[DataSport Strava Webhook] background processing failed:", err);
      }
    });

    return NextResponse.json({ ok: true, queued: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
