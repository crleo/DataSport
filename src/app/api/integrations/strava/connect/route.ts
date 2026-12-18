import { NextResponse } from "next/server";
import { getStravaConfig, resolveRequestOrigin } from "@/lib/import/strava";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const origin = resolveRequestOrigin(request);
  const cfg = getStravaConfig(origin);
  if (!cfg.clientId || !cfg.clientSecret) {
    return NextResponse.json(
      { ok: false, message: "STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET manquants." },
      { status: 400 }
    );
  }
  const url = new URL("https://www.strava.com/oauth/authorize");
  url.searchParams.set("client_id", cfg.clientId);
  url.searchParams.set("redirect_uri", cfg.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("approval_prompt", "auto");
  url.searchParams.set("scope", "read,activity:read_all");
  return NextResponse.redirect(url);
}
