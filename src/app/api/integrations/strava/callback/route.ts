import { NextResponse } from "next/server";
import { exchangeStravaCode } from "@/lib/import/strava";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const baseUrl = process.env.APP_BASE_URL ?? "http://localhost:3000";

  if (!code) {
    return NextResponse.redirect(`${baseUrl}/settings?tab=integrations&strava=error`);
  }
  try {
    await exchangeStravaCode(code);
    return NextResponse.redirect(`${baseUrl}/settings?tab=integrations&strava=ok`);
  } catch {
    return NextResponse.redirect(`${baseUrl}/settings?tab=integrations&strava=error`);
  }
}
