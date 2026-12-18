import { NextResponse } from "next/server";
import { searchLocalRaceCatalog, type RaceCategory } from "@/lib/race/race-catalog";
import { searchRacesWebFree } from "@/lib/race/web-race-search";
import type { SportType } from "@/lib/schemas/settings";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const sport = (searchParams.get("sport") ?? "all") as SportType | "all";
  const category = (searchParams.get("category") ?? "all") as RaceCategory | "all";

  const races = searchLocalRaceCatalog({ query, sport, category, limit: 30 });
  return NextResponse.json({ ok: true, races });
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      query?: string;
      sport?: SportType | "all";
      category?: RaceCategory | "all";
      includeWeb?: boolean;
    };
    const query = (body.query ?? "").trim();
    const sport = body.sport ?? "all";
    const category = body.category ?? "all";

    const local = searchLocalRaceCatalog({ query, sport, category, limit: 20 });
    if (!body.includeWeb || query.length < 2) {
      return NextResponse.json({ ok: true, races: local, webUsed: false, sourcesUsed: [] });
    }

    const { races: webRaces, sourcesUsed } = await searchRacesWebFree({
      query,
      sport,
      category,
    });

    const seen = new Set(
      local.map((r) => `${r.name.toLowerCase().slice(0, 18)}:${r.date.slice(0, 7)}`)
    );
    const merged = [...local];
    for (const wr of webRaces) {
      const key = `${wr.name.toLowerCase().slice(0, 18)}:${wr.date.slice(0, 7)}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(wr);
      }
    }

    return NextResponse.json({
      ok: true,
      races: merged,
      webUsed: true,
      sourcesUsed,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la recherche de courses.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
