import type { SportType } from "@/lib/schemas/settings";
import { todayIso } from "@/lib/date";

export type RaceCategory =
  | "10k"
  | "semi"
  | "marathon"
  | "trail"
  | "cyclo"
  | "triathlon";

export interface RaceCatalogItem {
  id: string;
  name: string;
  sport: SportType;
  category: RaceCategory;
  date: string; // YYYY-MM-DD
  location: string;
  country: string;
  distanceKm: number;
  elevationGainM: number;
  notes?: string;
  source: "catalog" | "web";
}

interface RawCatalogRace {
  id: string;
  name: string;
  sport: SportType;
  category: RaceCategory;
  month: number; // 1-12
  day: number; // 1-31
  location: string;
  country: string;
  distanceKm: number;
  elevationGainM: number;
  notes?: string;
}

const RAW_RACES: RawCatalogRace[] = [
  // Marathons
  { id: "marathon-paris", name: "Marathon de Paris", sport: "run", category: "marathon", month: 4, day: 12, location: "Paris", country: "France", distanceKm: 42.2, elevationGainM: 180, notes: "Parcours urbain roulant" },
  { id: "marathon-lyon", name: "Run In Lyon — Marathon", sport: "run", category: "marathon", month: 10, day: 4, location: "Lyon", country: "France", distanceKm: 42.2, elevationGainM: 160, notes: "Quais de Saône et Rhône" },
  { id: "marathon-annecy", name: "Marathon du Lac d'Annecy", sport: "run", category: "marathon", month: 4, day: 19, location: "Annecy", country: "France", distanceKm: 42.2, elevationGainM: 110, notes: "Très roulant bord de lac" },
  { id: "marathon-larochelle", name: "Marathon de La Rochelle", sport: "run", category: "marathon", month: 11, day: 29, location: "La Rochelle", country: "France", distanceKm: 42.2, elevationGainM: 90, notes: "Rapide, idéal chrono automne" },
  { id: "marathon-nice-cannes", name: "Marathon des Alpes-Maritimes (Nice-Cannes)", sport: "run", category: "marathon", month: 11, day: 8, location: "Nice / Cannes", country: "France", distanceKm: 42.2, elevationGainM: 140, notes: "Bord de mer" },
  { id: "marathon-bordeaux", name: "Marathon de Bordeaux", sport: "run", category: "marathon", month: 11, day: 22, location: "Bordeaux", country: "France", distanceKm: 42.2, elevationGainM: 120 },
  { id: "marathon-nantes", name: "Marathon de Nantes", sport: "run", category: "marathon", month: 4, day: 26, location: "Nantes", country: "France", distanceKm: 42.2, elevationGainM: 150 },
  { id: "marathon-toulouse", name: "Marathon de Toulouse Métropole", sport: "run", category: "marathon", month: 11, day: 1, location: "Toulouse", country: "France", distanceKm: 42.2, elevationGainM: 110 },
  { id: "marathon-valence", name: "Marathon de Valence", sport: "run", category: "marathon", month: 12, day: 6, location: "Valence", country: "Espagne", distanceKm: 42.2, elevationGainM: 60, notes: "Ultra rapide, plat" },
  { id: "marathon-berlin", name: "Marathon de Berlin", sport: "run", category: "marathon", month: 9, day: 27, location: "Berlin", country: "Allemagne", distanceKm: 42.2, elevationGainM: 50, notes: "Major — parcours record" },
  { id: "marathon-barcelone", name: "Zurich Marató Barcelona", sport: "run", category: "marathon", month: 3, day: 15, location: "Barcelone", country: "Espagne", distanceKm: 42.2, elevationGainM: 140 },
  { id: "marathon-amsterdam", name: "TCS Amsterdam Marathon", sport: "run", category: "marathon", month: 10, day: 18, location: "Amsterdam", country: "Pays-Bas", distanceKm: 42.2, elevationGainM: 45 },

  // Semi-marathons
  { id: "semi-paris", name: "Semi-Marathon de Paris", sport: "run", category: "semi", month: 3, day: 8, location: "Paris", country: "France", distanceKm: 21.1, elevationGainM: 110 },
  { id: "semi-boulogne", name: "Semi-Marathon de Boulogne-Billancourt", sport: "run", category: "semi", month: 11, day: 15, location: "Boulogne-Billancourt", country: "France", distanceKm: 21.1, elevationGainM: 65, notes: "Très rapide" },
  { id: "semi-lille", name: "Semi-Marathon de Lille", sport: "run", category: "semi", month: 3, day: 22, location: "Lille", country: "France", distanceKm: 21.1, elevationGainM: 50, notes: "Un des plus rapides de France" },
  { id: "semi-lyon", name: "Run In Lyon — Semi-Marathon", sport: "run", category: "semi", month: 10, day: 4, location: "Lyon", country: "France", distanceKm: 21.1, elevationGainM: 80 },
  { id: "semi-annecy", name: "Semi-Marathon du Lac d'Annecy", sport: "run", category: "semi", month: 4, day: 19, location: "Annecy", country: "France", distanceKm: 21.1, elevationGainM: 60 },
  { id: "semi-bordeaux", name: "Semi-Marathon de Bordeaux", sport: "run", category: "semi", month: 11, day: 22, location: "Bordeaux", country: "France", distanceKm: 21.1, elevationGainM: 60 },
  { id: "semi-nice", name: "Semi-Marathon International de Nice", sport: "run", category: "semi", month: 4, day: 26, location: "Nice", country: "France", distanceKm: 21.1, elevationGainM: 40, notes: "Promenade des Anglais" },
  { id: "semi-valence", name: "Medio Maratón Valencia", sport: "run", category: "semi", month: 10, day: 25, location: "Valence", country: "Espagne", distanceKm: 21.1, elevationGainM: 35, notes: "Ultra rapide" },
  { id: "paris-versailles", name: "Paris-Versailles (16 km)", sport: "run", category: "semi", month: 9, day: 27, location: "Paris / Versailles", country: "France", distanceKm: 16.2, elevationGainM: 210, notes: "Côte des Gardes" },
  { id: "marseille-cassis", name: "Marseille-Cassis (20 km)", sport: "run", category: "semi", month: 10, day: 25, location: "Marseille / Cassis", country: "France", distanceKm: 20, elevationGainM: 330, notes: "Col de la Gineste" },

  // 10 km
  { id: "10k-prom-classic", name: "Prom'Classic Nice 10 km", sport: "run", category: "10k", month: 1, day: 10, location: "Nice", country: "France", distanceKm: 10, elevationGainM: 15, notes: "Très roulant" },
  { id: "10k-paris-16", name: "10 km de Paris (Champs-Élysées / 16e)", sport: "run", category: "10k", month: 6, day: 7, location: "Paris", country: "France", distanceKm: 10, elevationGainM: 40 },
  { id: "10k-houilles", name: "Corrida de Houilles 10 km", sport: "run", category: "10k", month: 12, day: 20, location: "Houilles", country: "France", distanceKm: 10, elevationGainM: 25, notes: "Label international" },
  { id: "10k-lyon", name: "Run In Lyon — 10 km", sport: "run", category: "10k", month: 10, day: 4, location: "Lyon", country: "France", distanceKm: 10, elevationGainM: 30 },
  { id: "10k-lille", name: "10 km de Lille", sport: "run", category: "10k", month: 3, day: 22, location: "Lille", country: "France", distanceKm: 10, elevationGainM: 20 },

  // Trails
  { id: "trail-saintelyon", name: "SaintéLyon (82 km)", sport: "run", category: "trail", month: 11, day: 28, location: "Saint-Étienne / Lyon", country: "France", distanceKm: 82, elevationGainM: 2200, notes: "Nocturne hivernal" },
  { id: "trail-saintesprint", name: "SaintéSprint (24 km)", sport: "run", category: "trail", month: 11, day: 28, location: "Soucieu / Lyon", country: "France", distanceKm: 24, elevationGainM: 450 },
  { id: "trail-utmb-occ", name: "UTMB — OCC (57 km)", sport: "run", category: "trail", month: 8, day: 27, location: "Chamonix", country: "France", distanceKm: 57, elevationGainM: 3500, notes: "Montagne technique" },
  { id: "trail-utmb-ccc", name: "UTMB — CCC (101 km)", sport: "run", category: "trail", month: 8, day: 28, location: "Chamonix", country: "France", distanceKm: 101, elevationGainM: 6050 },
  { id: "trail-mont-blanc-42", name: "Marathon du Mont-Blanc (42 km)", sport: "run", category: "trail", month: 6, day: 28, location: "Chamonix", country: "France", distanceKm: 42, elevationGainM: 2540 },
  { id: "trail-maxirace", name: "MaXi-Race du Lac d'Annecy (42 km)", sport: "run", category: "trail", month: 5, day: 30, location: "Annecy", country: "France", distanceKm: 42, elevationGainM: 2400 },
  { id: "trail-ecotrail-paris", name: "EcoTrail de Paris (45 km)", sport: "run", category: "trail", month: 3, day: 21, location: "Paris", country: "France", distanceKm: 45, elevationGainM: 900, notes: "Trail roulant" },
  { id: "trail-templiers", name: "Grand Trail des Templiers (80 km)", sport: "run", category: "trail", month: 10, day: 18, location: "Millau", country: "France", distanceKm: 80, elevationGainM: 3500 },
  { id: "trail-ventoux", name: "Ergysport Trail du Ventoux (46 km)", sport: "run", category: "trail", month: 3, day: 14, location: "Bédoin", country: "France", distanceKm: 46, elevationGainM: 2400 },

  // Cyclosportives
  { id: "cyclo-etape-tour", name: "L'Étape du Tour de France", sport: "bike", category: "cyclo", month: 7, day: 19, location: "Alpes / Pyrénées", country: "France", distanceKm: 145, elevationGainM: 4200, notes: "Haute montagne" },
  { id: "cyclo-marmotte", name: "La Marmotte Granfondo Alpes", sport: "bike", category: "cyclo", month: 6, day: 28, location: "Bourg-d'Oisans", country: "France", distanceKm: 177, elevationGainM: 5000, notes: "Glandon, Télégraphe, Galibier, Alpe d'Huez" },
  { id: "cyclo-ardechoise", name: "L'Ardéchoise (La Volcanique 176 km)", sport: "bike", category: "cyclo", month: 6, day: 20, location: "Saint-Félicien", country: "France", distanceKm: 176, elevationGainM: 3200 },
  { id: "cyclo-ventoux", name: "GF Mont Ventoux", sport: "bike", category: "cyclo", month: 6, day: 7, location: "Vaison-la-Romaine", country: "France", distanceKm: 121, elevationGainM: 3600 },
  { id: "cyclo-trois-ballons", name: "Les 3 Ballons Granfondo", sport: "bike", category: "cyclo", month: 6, day: 6, location: "Ronchamp", country: "France", distanceKm: 178, elevationGainM: 4000 },

  // Triathlons
  { id: "tri-703-aix", name: "IRONMAN 70.3 Pays d'Aix", sport: "other", category: "triathlon", month: 5, day: 17, location: "Aix-en-Provence", country: "France", distanceKm: 113, elevationGainM: 1200, notes: "1,9 km nat · 90 km vélo · 21,1 km cap" },
  { id: "tri-703-vichy", name: "IRONMAN 70.3 Vichy", sport: "other", category: "triathlon", month: 8, day: 23, location: "Vichy", country: "France", distanceKm: 113, elevationGainM: 950, notes: "1,9 km nat · 90 km vélo · 21,1 km cap" },
  { id: "tri-alpe-dhuez", name: "Triathlon de l'Alpe d'Huez (L)", sport: "other", category: "triathlon", month: 7, day: 29, location: "Alpe d'Huez", country: "France", distanceKm: 140, elevationGainM: 3200, notes: "2,2 km · 118 km · 20 km" },
  { id: "tri-gerardmer", name: "Triathlon de Gérardmer (XL)", sport: "other", category: "triathlon", month: 9, day: 5, location: "Gérardmer", country: "France", distanceKm: 116, elevationGainM: 1900, notes: "1,9 km · 93 km · 21 km" },
  { id: "tri-im-nice", name: "IRONMAN France Nice", sport: "other", category: "triathlon", month: 6, day: 28, location: "Nice", country: "France", distanceKm: 226, elevationGainM: 2500, notes: "3,8 km · 180 km · 42,2 km" },
];

function nextUpcomingDate(month: number, day: number, referenceToday: string): string {
  const [y, m, d] = referenceToday.split("-").map(Number);
  const candidateThisYear = `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  if (month > m || (month === m && day >= d)) {
    return candidateThisYear;
  }
  return `${y + 1}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function getAllCatalogRaces(refToday = todayIso()): RaceCatalogItem[] {
  return RAW_RACES.map((r) => ({
    id: r.id,
    name: r.name,
    sport: r.sport,
    category: r.category,
    date: nextUpcomingDate(r.month, r.day, refToday),
    location: r.location,
    country: r.country,
    distanceKm: r.distanceKm,
    elevationGainM: r.elevationGainM,
    notes: r.notes,
    source: "catalog" as const,
  })).sort((a, b) => a.date.localeCompare(b.date));
}

export function searchLocalRaceCatalog(params: {
  query?: string;
  sport?: SportType | "all";
  category?: RaceCategory | "all";
  limit?: number;
  refToday?: string;
}): RaceCatalogItem[] {
  const all = getAllCatalogRaces(params.refToday);
  const q = normalize((params.query ?? "").trim());
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  const filtered = all.filter((r) => {
    if (params.sport && params.sport !== "all" && r.sport !== params.sport) {
      return false;
    }
    if (params.category && params.category !== "all" && r.category !== params.category) {
      return false;
    }
    if (tokens.length === 0) return true;
    const hay = normalize(
      `${r.name} ${r.location} ${r.country} ${r.category} ${r.distanceKm}km ${r.notes ?? ""}`
    );
    return tokens.every((t) => hay.includes(t));
  });

  return filtered.slice(0, params.limit ?? 20);
}
