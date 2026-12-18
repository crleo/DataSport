import { addDays, todayIso } from "@/lib/date";
import type { RaceCatalogItem, RaceCategory } from "@/lib/race/race-catalog";
import type { SportType } from "@/lib/schemas/settings";

function inferCategoryAndDistance(text: string): {
  sport: SportType;
  category: RaceCategory;
  distanceKm: number;
  elevationGainM: number;
} {
  const lower = text.toLowerCase();
  const kmMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*km/);
  const kmParsed = kmMatch ? Number(kmMatch[1].replace(",", ".")) : null;
  const elevMatch = lower.match(/(\d{3,5})\s*(?:m\s*d\+|d\+|m\s*de\s*dénivelé)/);
  const elevParsed = elevMatch ? Number(elevMatch[1]) : 0;

  if (/triathlon|ironman|70\.3|duathlon/.test(lower)) {
    return {
      sport: "other",
      category: "triathlon",
      distanceKm: kmParsed ?? (/70\.3|half|l\b/.test(lower) ? 113 : 226),
      elevationGainM: elevParsed,
    };
  }
  if (/cyclo|granfondo|gran fondo|étape du tour|marmotte|vélo|velo/.test(lower)) {
    return {
      sport: "bike",
      category: "cyclo",
      distanceKm: kmParsed ?? 130,
      elevationGainM: elevParsed || 2200,
    };
  }
  if (/trail|ultra|utmb|montagne|vertical/.test(lower)) {
    return {
      sport: "run",
      category: "trail",
      distanceKm: kmParsed ?? 42,
      elevationGainM: elevParsed || 1800,
    };
  }
  if (/semi[- ]?marathon|half[- ]?marathon|21[.,]1/.test(lower)) {
    return {
      sport: "run",
      category: "semi",
      distanceKm: 21.1,
      elevationGainM: elevParsed || 80,
    };
  }
  if (/\b10\s*k|\b10\s*km|corrida/.test(lower)) {
    return {
      sport: "run",
      category: "10k",
      distanceKm: 10,
      elevationGainM: elevParsed || 30,
    };
  }
  if (/marathon|42[.,]2|42[.,]195/.test(lower)) {
    return {
      sport: "run",
      category: "marathon",
      distanceKm: 42.2,
      elevationGainM: elevParsed || 120,
    };
  }
  return {
    sport: "run",
    category: kmParsed && kmParsed <= 12 ? "10k" : kmParsed && kmParsed <= 25 ? "semi" : "marathon",
    distanceKm: kmParsed ?? 21.1,
    elevationGainM: elevParsed,
  };
}

function parseUsDateToIso(dateStr: string | undefined, fallback: string): string {
  if (!dateStr) return fallback;
  // RunSignup returns "MM/DD/YYYY"
  const m = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  return fallback;
}

/** Queries RunSignup public read-only JSON REST API (no key required). */
async function searchRunSignupPublic(query: string): Promise<RaceCatalogItem[]> {
  const today = todayIso();
  const url = new URL("https://runsignup.com/Rest/races");
  url.searchParams.set("format", "json");
  url.searchParams.set("name", query);
  url.searchParams.set("start_date", today);
  url.searchParams.set("results_per_page", "8");

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json", "User-Agent": "DataSport/2.1" },
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) return [];

  const json = (await res.json()) as {
    races?: Array<{
      race?: {
        race_id?: number;
        name?: string;
        next_date?: string;
        address?: { city?: string; country_code?: string };
      };
    }>;
  };

  const out: RaceCatalogItem[] = [];
  for (const wrapper of json.races ?? []) {
    const r = wrapper.race;
    if (!r?.name) continue;
    const meta = inferCategoryAndDistance(r.name);
    out.push({
      id: `rs-${r.race_id ?? Math.random().toString(36).slice(2, 8)}`,
      name: r.name.trim(),
      sport: meta.sport,
      category: meta.category,
      date: parseUsDateToIso(r.next_date, addDays(today, 90)),
      location: r.address?.city?.trim() || "—",
      country: r.address?.country_code?.trim() || "Intl",
      distanceKm: meta.distanceKm,
      elevationGainM: meta.elevationGainM,
      notes: "Source publique RunSignup",
      source: "web",
    });
  }
  return out;
}

/** Queries French Wikipedia public MediaWiki API for endurance events (no key required). */
async function searchWikipediaFrRaces(query: string): Promise<RaceCatalogItem[]> {
  const today = todayIso();
  const url = new URL("https://fr.wikipedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("list", "search");
  url.searchParams.set(
    "srsearch",
    `${query} (marathon OR semi-marathon OR trail OR triathlon OR cyclosportive OR course à pied)`
  );
  url.searchParams.set("srlimit", "6");
  url.searchParams.set("utf8", "1");
  url.searchParams.set("format", "json");

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json", "User-Agent": "DataSport/2.1 (endurance planner)" },
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) return [];

  const json = (await res.json()) as {
    query?: {
      search?: Array<{ pageid: number; title: string; snippet?: string }>;
    };
  };

  const out: RaceCatalogItem[] = [];
  for (const item of json.query?.search ?? []) {
    const plainSnippet = (item.snippet ?? "").replace(/<[^>]+>/g, " ");
    const combined = `${item.title} ${plainSnippet}`;
    if (!/marathon|trail|triathlon|cyclo|course|km|ironman|ultra|corrida|foulées/i.test(combined)) {
      continue;
    }
    const meta = inferCategoryAndDistance(combined);
    out.push({
      id: `wiki-${item.pageid}`,
      name: item.title,
      sport: meta.sport,
      category: meta.category,
      date: addDays(today, 90),
      location: "À vérifier",
      country: "Europe",
      distanceKm: meta.distanceKm,
      elevationGainM: meta.elevationGainM,
      notes: plainSnippet.slice(0, 90).trim(),
      source: "web",
    });
  }
  return out;
}

/**
 * Searches public, key-free web endpoints for endurance races (zero Gemini/AI dependency).
 * Gracefully degrades if any upstream is unreachable.
 */
export async function searchRacesWebFree(params: {
  query: string;
  sport?: SportType | "all";
  category?: RaceCategory | "all";
}): Promise<{ races: RaceCatalogItem[]; sourcesUsed: string[] }> {
  const q = params.query.trim();
  if (q.length < 2) return { races: [], sourcesUsed: [] };

  const [rsRes, wikiRes] = await Promise.allSettled([
    searchRunSignupPublic(q),
    searchWikipediaFrRaces(q),
  ]);

  const sourcesUsed: string[] = [];
  const raw: RaceCatalogItem[] = [];

  if (rsRes.status === "fulfilled" && rsRes.value.length > 0) {
    sourcesUsed.push("RunSignup");
    raw.push(...rsRes.value);
  }
  if (wikiRes.status === "fulfilled" && wikiRes.value.length > 0) {
    sourcesUsed.push("Wikipedia FR");
    raw.push(...wikiRes.value);
  }

  const filtered = raw.filter((r) => {
    if (params.sport && params.sport !== "all" && r.sport !== params.sport) return false;
    if (params.category && params.category !== "all" && r.category !== params.category) {
      return false;
    }
    return true;
  });

  // Deduplicate by normalized name prefix
  const seen = new Set<string>();
  const unique: RaceCatalogItem[] = [];
  for (const r of filtered) {
    const key = r.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").slice(0, 24);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(r);
  }

  return { races: unique.slice(0, 10), sourcesUsed };
}
