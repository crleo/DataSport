import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { syncRecentStravaActivities } from "@/lib/import/strava";

export const dynamic = "force-dynamic";

export async function POST(): Promise<NextResponse> {
  try {
    const stats = await syncRecentStravaActivities(14);
    revalidatePath("/");
    revalidatePath("/analytics");
    revalidatePath("/nutrition");
    return NextResponse.json({
      ok: true,
      message: `Strava : ${stats.imported} importée(s), ${stats.merged} fusionnée(s), ${stats.duplicates} doublon(s).`,
      stats,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur synchronisation Strava.";
    return NextResponse.json({ ok: false, message: msg, error: msg }, { status: 500 });
  }
}
