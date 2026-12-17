import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createStravaWebhookSubscription,
  deleteStravaWebhookSubscription,
  getStravaConfig,
  getStravaWebhookSubscription,
} from "@/lib/import/strava";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const cfg = getStravaConfig();
    const subscription = await getStravaWebhookSubscription();
    return NextResponse.json({
      ok: true,
      subscription,
      defaultCallbackUrl: cfg.webhookCallbackUrl,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lecture webhook Strava.";
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}

const createSchema = z.object({
  callbackUrl: z.string().url().optional(),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = createSchema.safeParse(body);
    const subscription = await createStravaWebhookSubscription(
      parsed.success ? parsed.data.callbackUrl : undefined
    );
    return NextResponse.json({
      ok: true,
      message: `Webhook Strava activé (#${subscription.id}).`,
      subscription,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur activation webhook Strava.";
    return NextResponse.json({ ok: false, message: msg }, { status: 400 });
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ ok: false, message: "ID d'abonnement invalide." }, { status: 400 });
    }
    await deleteStravaWebhookSubscription(id);
    return NextResponse.json({ ok: true, message: "Webhook Strava supprimé." });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur suppression webhook Strava.";
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}
