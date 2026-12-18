import { NextResponse } from "next/server";
import { exchangeStravaCode, resolveRequestOrigin } from "@/lib/import/strava";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const errorParam = searchParams.get("error");
  const origin = resolveRequestOrigin(request);

  if (errorParam || !code) {
    return NextResponse.redirect(
      `${origin}/settings?tab=integrations&strava=error&reason=${encodeURIComponent(errorParam ?? "missing_code")}`
    );
  }
  try {
    await exchangeStravaCode(code);
    return NextResponse.redirect(`${origin}/settings?tab=integrations&strava=ok`);
  } catch (err) {
    const reason = err instanceof Error ? err.message : "exchange_failed";
    console.error("[DataSport Strava Callback]", err);
    return NextResponse.redirect(
      `${origin}/settings?tab=integrations&strava=error&reason=${encodeURIComponent(reason.slice(0, 120))}`
    );
  }
}
