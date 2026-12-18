import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  StravaRateLimitError,
  syncRecentStravaActivities,
} from "@/lib/import/strava";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    let days = 14;
    try {
      const text = await request.text();
      if (text.trim()) {
        const body = JSON.parse(text) as { days?: unknown };
        const n = Number(body.days);
        if (Number.isFinite(n) && n >= 1) {
          days = Math.min(180, Math.round(n));
        }
      }
    } catch {
      // default 14 days
    }

    const stats = await syncRecentStravaActivities(days);
    revalidatePath("/");
    revalidatePath("/analytics");
    revalidatePath("/nutrition");

    const baseMsg = `Strava (${stats.days}j) : ${stats.imported} importée(s), ${stats.merged} fusionnée(s), ${stats.duplicates} déjà présente(s).`;
    const message = stats.rateLimited
      ? `${baseMsg} Quota API atteint (${stats.remaining} restante(s)) — relance dans 15 min pour terminer.`
      : baseMsg;

    return NextResponse.json({
      ok: true,
      message,
      stats,
    });
  } catch (error) {
    const status = error instanceof StravaRateLimitError ? 429 : 500;
    const msg =
      error instanceof Error ? error.message : "Erreur synchronisation Strava.";
    return NextResponse.json({ ok: false, message: msg, error: msg }, { status });
  }
}
