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
  month: number;
  day: number;
  location: string;
  country: string;
  distanceKm: number;
  elevationGainM: number;
  notes?: string;
}

const RAW_RACES: RawCatalogRace[] = [
  // --- Marathons FR & EU ---
  { id: "marathon-paris", name: "Marathon de Paris", sport: "run", category: "marathon", month: 4, day: 12, location: "Paris", country: "France", distanceKm: 42.2, elevationGainM: 180, notes: "Urbain roulant" },
  { id: "marathon-lyon", name: "Run In Lyon — Marathon", sport: "run", category: "marathon", month: 10, day: 4, location: "Lyon", country: "France", distanceKm: 42.2, elevationGainM: 160 },
  { id: "marathon-annecy", name: "Marathon du Lac d'Annecy", sport: "run", category: "marathon", month: 4, day: 19, location: "Annecy", country: "France", distanceKm: 42.2, elevationGainM: 110, notes: "Bord de lac rapide" },
  { id: "marathon-larochelle", name: "Marathon de La Rochelle", sport: "run", category: "marathon", month: 11, day: 29, location: "La Rochelle", country: "France", distanceKm: 42.2, elevationGainM: 90, notes: "Idéal chrono automne" },
  { id: "marathon-nice-cannes", name: "Marathon des Alpes-Maritimes (Nice-Cannes)", sport: "run", category: "marathon", month: 11, day: 8, location: "Nice / Cannes", country: "France", distanceKm: 42.2, elevationGainM: 140 },
  { id: "marathon-bordeaux", name: "Marathon de Bordeaux", sport: "run", category: "marathon", month: 11, day: 22, location: "Bordeaux", country: "France", distanceKm: 42.2, elevationGainM: 120 },
  { id: "marathon-nantes", name: "Marathon de Nantes", sport: "run", category: "marathon", month: 4, day: 26, location: "Nantes", country: "France", distanceKm: 42.2, elevationGainM: 150 },
  { id: "marathon-toulouse", name: "Marathon de Toulouse Métropole", sport: "run", category: "marathon", month: 11, day: 1, location: "Toulouse", country: "France", distanceKm: 42.2, elevationGainM: 110 },
  { id: "marathon-rennes", name: "Marathon Vert de Rennes", sport: "run", category: "marathon", month: 10, day: 25, location: "Rennes", country: "France", distanceKm: 42.2, elevationGainM: 140 },
  { id: "marathon-montpellier", name: "Marathon de Montpellier", sport: "run", category: "marathon", month: 3, day: 22, location: "Montpellier", country: "France", distanceKm: 42.2, elevationGainM: 130 },
  { id: "marathon-reims", name: "Reims Champagne Run — Marathon", sport: "run", category: "marathon", month: 10, day: 11, location: "Reims", country: "France", distanceKm: 42.2, elevationGainM: 120 },
  { id: "marathon-deauville", name: "Marathon International inDeauville", sport: "run", category: "marathon", month: 11, day: 15, location: "Deauville", country: "France", distanceKm: 42.2, elevationGainM: 190 },
  { id: "marathon-medoc", name: "Marathon du Médoc", sport: "run", category: "marathon", month: 9, day: 12, location: "Pauillac", country: "France", distanceKm: 42.2, elevationGainM: 210, notes: "Vignobles & festif" },
  { id: "marathon-beaujolais", name: "Marathon International du Beaujolais", sport: "run", category: "marathon", month: 11, day: 21, location: "Villefranche-sur-Saône", country: "France", distanceKm: 42.2, elevationGainM: 380 },
  { id: "marathon-msm", name: "Marathon de la Baie du Mont-Saint-Michel", sport: "run", category: "marathon", month: 5, day: 31, location: "Cancale / Mont-St-Michel", country: "France", distanceKm: 42.2, elevationGainM: 80, notes: "Très plat" },
  { id: "marathon-albi", name: "Marathon d'Albi", sport: "run", category: "marathon", month: 4, day: 26, location: "Albi", country: "France", distanceKm: 42.2, elevationGainM: 140 },
  { id: "marathon-poitiers", name: "Marathon Poitiers-Futuroscope", sport: "run", category: "marathon", month: 5, day: 24, location: "Poitiers", country: "France", distanceKm: 42.2, elevationGainM: 190 },
  { id: "marathon-senart", name: "Marathon de Sénart", sport: "run", category: "marathon", month: 5, day: 1, location: "Sénart", country: "France", distanceKm: 42.2, elevationGainM: 100 },
  { id: "marathon-royan", name: "Marathon de Royan Côte de Beauté", sport: "run", category: "marathon", month: 5, day: 30, location: "Royan", country: "France", distanceKm: 42.2, elevationGainM: 130 },
  { id: "marathon-marseille", name: "Run In Marseille — Marathon", sport: "run", category: "marathon", month: 3, day: 29, location: "Marseille", country: "France", distanceKm: 42.2, elevationGainM: 240 },
  { id: "marathon-valence", name: "Marathon de Valence", sport: "run", category: "marathon", month: 12, day: 6, location: "Valence", country: "Espagne", distanceKm: 42.2, elevationGainM: 60, notes: "Ultra rapide" },
  { id: "marathon-seville", name: "Zurich Maratón de Sevilla", sport: "run", category: "marathon", month: 2, day: 22, location: "Séville", country: "Espagne", distanceKm: 42.2, elevationGainM: 40, notes: "Le plus plat d'Europe" },
  { id: "marathon-barcelone", name: "Zurich Marató Barcelona", sport: "run", category: "marathon", month: 3, day: 15, location: "Barcelone", country: "Espagne", distanceKm: 42.2, elevationGainM: 140 },
  { id: "marathon-berlin", name: "BMW Berlin Marathon", sport: "run", category: "marathon", month: 9, day: 27, location: "Berlin", country: "Allemagne", distanceKm: 42.2, elevationGainM: 50, notes: "Major — parcours record" },
  { id: "marathon-londres", name: "TCS London Marathon", sport: "run", category: "marathon", month: 4, day: 26, location: "Londres", country: "Royaume-Uni", distanceKm: 42.2, elevationGainM: 100, notes: "World Marathon Major" },
  { id: "marathon-amsterdam", name: "TCS Amsterdam Marathon", sport: "run", category: "marathon", month: 10, day: 18, location: "Amsterdam", country: "Pays-Bas", distanceKm: 42.2, elevationGainM: 45 },
  { id: "marathon-rotterdam", name: "NN Marathon Rotterdam", sport: "run", category: "marathon", month: 4, day: 12, location: "Rotterdam", country: "Pays-Bas", distanceKm: 42.2, elevationGainM: 40, notes: "Très rapide" },
  { id: "marathon-rome", name: "Run Rome The Marathon", sport: "run", category: "marathon", month: 3, day: 22, location: "Rome", country: "Italie", distanceKm: 42.2, elevationGainM: 170 },
  { id: "marathon-milan", name: "Milano Marathon", sport: "run", category: "marathon", month: 4, day: 5, location: "Milan", country: "Italie", distanceKm: 42.2, elevationGainM: 70 },
  { id: "marathon-geneve", name: "Generali Genève Marathon", sport: "run", category: "marathon", month: 5, day: 10, location: "Genève", country: "Suisse", distanceKm: 42.2, elevationGainM: 180 },
  { id: "marathon-vienne", name: "Vienna City Marathon", sport: "run", category: "marathon", month: 4, day: 19, location: "Vienne", country: "Autriche", distanceKm: 42.2, elevationGainM: 90 },
  { id: "marathon-francfort", name: "Mainova Frankfurt Marathon", sport: "run", category: "marathon", month: 10, day: 25, location: "Francfort", country: "Allemagne", distanceKm: 42.2, elevationGainM: 60 },
  { id: "marathon-prague", name: "Prague International Marathon", sport: "run", category: "marathon", month: 5, day: 3, location: "Prague", country: "Tchéquie", distanceKm: 42.2, elevationGainM: 110 },
  { id: "marathon-lisbonne", name: "EDP Maratona de Lisboa", sport: "run", category: "marathon", month: 10, day: 11, location: "Lisbonne", country: "Portugal", distanceKm: 42.2, elevationGainM: 140 },

  // --- Semi-marathons FR & EU ---
  { id: "semi-paris", name: "Harmonie Mutuelle Semi de Paris", sport: "run", category: "semi", month: 3, day: 8, location: "Paris", country: "France", distanceKm: 21.1, elevationGainM: 110 },
  { id: "semi-boulogne", name: "Semi-Marathon de Boulogne-Billancourt", sport: "run", category: "semi", month: 11, day: 15, location: "Boulogne-Billancourt", country: "France", distanceKm: 21.1, elevationGainM: 65, notes: "Très rapide" },
  { id: "semi-lille", name: "Semi-Marathon de Lille", sport: "run", category: "semi", month: 3, day: 22, location: "Lille", country: "France", distanceKm: 21.1, elevationGainM: 50, notes: "Parcours record" },
  { id: "semi-lyon", name: "Run In Lyon — Semi-Marathon", sport: "run", category: "semi", month: 10, day: 4, location: "Lyon", country: "France", distanceKm: 21.1, elevationGainM: 80 },
  { id: "semi-annecy", name: "Semi-Marathon du Lac d'Annecy", sport: "run", category: "semi", month: 4, day: 19, location: "Annecy", country: "France", distanceKm: 21.1, elevationGainM: 60 },
  { id: "semi-nice", name: "Semi-Marathon International de Nice", sport: "run", category: "semi", month: 4, day: 26, location: "Nice", country: "France", distanceKm: 21.1, elevationGainM: 55 },
  { id: "semi-bordeaux", name: "Semi-Marathon de Bordeaux", sport: "run", category: "semi", month: 11, day: 22, location: "Bordeaux", country: "France", distanceKm: 21.1, elevationGainM: 70 },
  { id: "semi-nantes", name: "Semi-Marathon de Nantes", sport: "run", category: "semi", month: 4, day: 26, location: "Nantes", country: "France", distanceKm: 21.1, elevationGainM: 80 },
  { id: "semi-toulouse", name: "Semi-Marathon de Toulouse", sport: "run", category: "semi", month: 11, day: 1, location: "Toulouse", country: "France", distanceKm: 21.1, elevationGainM: 60 },
  { id: "semi-strasbourg", name: "Courses de Strasbourg — Semi", sport: "run", category: "semi", month: 5, day: 17, location: "Strasbourg", country: "France", distanceKm: 21.1, elevationGainM: 50 },
  { id: "semi-marseille", name: "Run In Marseille — Semi-Marathon", sport: "run", category: "semi", month: 3, day: 29, location: "Marseille", country: "France", distanceKm: 21.1, elevationGainM: 120 },
  { id: "semi-reims", name: "Reims Champagne Run — Semi", sport: "run", category: "semi", month: 10, day: 11, location: "Reims", country: "France", distanceKm: 21.1, elevationGainM: 60 },
  { id: "semi-rambouillet", name: "Semi-Marathon de Rambouillet", sport: "run", category: "semi", month: 3, day: 15, location: "Rambouillet", country: "France", distanceKm: 21.1, elevationGainM: 120 },
  { id: "semi-phalempin", name: "Semi-Marathon de Phalempin", sport: "run", category: "semi", month: 6, day: 21, location: "Phalempin", country: "France", distanceKm: 21.1, elevationGainM: 70 },
  { id: "semi-beaune", name: "Semi-Marathon de la Vente des Vins de Beaune", sport: "run", category: "semi", month: 11, day: 14, location: "Beaune", country: "France", distanceKm: 21.1, elevationGainM: 170 },
  { id: "semi-vincennes", name: "Semi-Marathon du Bois de Vincennes", sport: "run", category: "semi", month: 10, day: 18, location: "Vincennes", country: "France", distanceKm: 21.1, elevationGainM: 85 },
  { id: "semi-auray-vannes", name: "Semi-Marathon Auray-Vannes", sport: "run", category: "semi", month: 9, day: 13, location: "Auray / Vannes", country: "France", distanceKm: 21.1, elevationGainM: 130 },
  { id: "semi-marvejols-mende", name: "Marvejols-Mende", sport: "run", category: "semi", month: 7, day: 19, location: "Marvejols / Mende", country: "France", distanceKm: 22.4, elevationGainM: 490, notes: "Classique vallonnée" },
  { id: "semi-valence", name: "Medio Maratón Valencia", sport: "run", category: "semi", month: 10, day: 25, location: "Valence", country: "Espagne", distanceKm: 21.1, elevationGainM: 35, notes: "Record du monde" },
  { id: "semi-barcelone", name: "eDreams Mitja Marató Barcelona", sport: "run", category: "semi", month: 2, day: 15, location: "Barcelone", country: "Espagne", distanceKm: 21.1, elevationGainM: 60 },
  { id: "semi-lisbonne", name: "EDP Meia Maratona de Lisboa", sport: "run", category: "semi", month: 3, day: 8, location: "Lisbonne", country: "Portugal", distanceKm: 21.1, elevationGainM: 45 },
  { id: "semi-berlin", name: "Generali Berlin Half Marathon", sport: "run", category: "semi", month: 3, day: 29, location: "Berlin", country: "Allemagne", distanceKm: 21.1, elevationGainM: 35 },
  { id: "semi-copenhague", name: "Copenhagen Half Marathon", sport: "run", category: "semi", month: 9, day: 20, location: "Copenhague", country: "Danemark", distanceKm: 21.1, elevationGainM: 30, notes: "SuperHalfs" },
  { id: "semi-prague", name: "Prague Half Marathon", sport: "run", category: "semi", month: 3, day: 28, location: "Prague", country: "Tchéquie", distanceKm: 21.1, elevationGainM: 55, notes: "SuperHalfs" },
  { id: "semi-geneve", name: "Semi-Marathon de Genève", sport: "run", category: "semi", month: 5, day: 10, location: "Genève", country: "Suisse", distanceKm: 21.1, elevationGainM: 90 },
  { id: "semi-lausanne", name: "Lausanne Marathon — Semi", sport: "run", category: "semi", month: 10, day: 25, location: "Lausanne", country: "Suisse", distanceKm: 21.1, elevationGainM: 95 },

  // --- 10 km / 15-20 km ---
  { id: "10k-paris", name: "Adidas 10K Paris", sport: "run", category: "10k", month: 6, day: 7, location: "Paris", country: "France", distanceKm: 10, elevationGainM: 45 },
  { id: "10k-paris-centre", name: "10 km de Paris Centre", sport: "run", category: "10k", month: 11, day: 15, location: "Paris", country: "France", distanceKm: 10, elevationGainM: 40 },
  { id: "10k-champs", name: "10 km des Champs-Élysées", sport: "run", category: "10k", month: 2, day: 1, location: "Paris", country: "France", distanceKm: 10, elevationGainM: 45 },
  { id: "20k-paris", name: "Vredestein 20 km de Paris", sport: "run", category: "semi", month: 10, day: 11, location: "Paris", country: "France", distanceKm: 20, elevationGainM: 120 },
  { id: "paris-versailles", name: "La Grande Classique Paris-Versailles", sport: "run", category: "semi", month: 9, day: 27, location: "Paris / Versailles", country: "France", distanceKm: 16.2, elevationGainM: 170, notes: "Côte des Gardes" },
  { id: "marseille-cassis", name: "Marseille-Cassis", sport: "run", category: "semi", month: 10, day: 25, location: "Marseille / Cassis", country: "France", distanceKm: 20, elevationGainM: 330, notes: "Col de la Gineste" },
  { id: "10k-lille", name: "10 km de Lille (Urban Trail / Semi)", sport: "run", category: "10k", month: 3, day: 22, location: "Lille", country: "France", distanceKm: 10, elevationGainM: 20, notes: "Très rapide" },
  { id: "10k-nice", name: "Prom'Classic Nice 10 km", sport: "run", category: "10k", month: 1, day: 10, location: "Nice", country: "France", distanceKm: 10, elevationGainM: 15, notes: "Promenade des Anglais" },
  { id: "10k-houilles", name: "Corrida Pédestre de Houilles", sport: "run", category: "10k", month: 12, day: 27, location: "Houilles", country: "France", distanceKm: 10, elevationGainM: 30, notes: "Label international" },
  { id: "10k-vincennes", name: "Foulées de Vincennes 10 km", sport: "run", category: "10k", month: 2, day: 8, location: "Vincennes", country: "France", distanceKm: 10, elevationGainM: 25 },
  { id: "10k-lyon", name: "Run In Lyon — 10 km", sport: "run", category: "10k", month: 10, day: 4, location: "Lyon", country: "France", distanceKm: 10, elevationGainM: 35 },
  { id: "10k-annecy", name: "10 km du Lac d'Annecy", sport: "run", category: "10k", month: 4, day: 18, location: "Annecy", country: "France", distanceKm: 10, elevationGainM: 25 },
  { id: "10k-bordeaux", name: "10 km des Quais de Bordeaux", sport: "run", category: "10k", month: 11, day: 8, location: "Bordeaux", country: "France", distanceKm: 10, elevationGainM: 20 },
  { id: "10k-nantes", name: "Foulées du Tram / 10 km Nantes", sport: "run", category: "10k", month: 10, day: 11, location: "Nantes", country: "France", distanceKm: 10, elevationGainM: 35 },
  { id: "10k-toulouse", name: "10 km de Toulouse", sport: "run", category: "10k", month: 11, day: 1, location: "Toulouse", country: "France", distanceKm: 10, elevationGainM: 25 },
  { id: "10k-strasbourg", name: "Courses de Strasbourg — 10 km", sport: "run", category: "10k", month: 5, day: 17, location: "Strasbourg", country: "France", distanceKm: 10, elevationGainM: 20 },
  { id: "10k-rennes", name: "Tout Rennes Court — 10 km", sport: "run", category: "10k", month: 10, day: 11, location: "Rennes", country: "France", distanceKm: 10, elevationGainM: 30 },
  { id: "10k-cannes", name: "10 km de Cannes", sport: "run", category: "10k", month: 2, day: 22, location: "Cannes", country: "France", distanceKm: 10, elevationGainM: 15, notes: "Croisette ultra plat" },
  { id: "10k-valence", name: "10K Valencia Ibercaja", sport: "run", category: "10k", month: 1, day: 11, location: "Valence", country: "Espagne", distanceKm: 10, elevationGainM: 15, notes: "10 km le plus rapide au monde" },

  // --- Trails & Ultras ---
  { id: "trail-utmb", name: "UTMB Mont-Blanc", sport: "run", category: "trail", month: 8, day: 28, location: "Chamonix", country: "France", distanceKm: 171, elevationGainM: 10000, notes: "Ultra mythique" },
  { id: "trail-ccc", name: "UTMB — CCC", sport: "run", category: "trail", month: 8, day: 28, location: "Courmayeur / Chamonix", country: "France", distanceKm: 101, elevationGainM: 6100 },
  { id: "trail-occ", name: "UTMB — OCC", sport: "run", category: "trail", month: 8, day: 27, location: "Orsières / Chamonix", country: "France", distanceKm: 57, elevationGainM: 3500 },
  { id: "trail-tds", name: "UTMB — TDS", sport: "run", category: "trail", month: 8, day: 25, location: "Courmayeur / Chamonix", country: "France", distanceKm: 148, elevationGainM: 9300 },
  { id: "trail-saintelyon", name: "SaintéLyon 82 km", sport: "run", category: "trail", month: 11, day: 29, location: "Saint-Étienne / Lyon", country: "France", distanceKm: 82, elevationGainM: 2200, notes: "Nocturne hivernal" },
  { id: "trail-saintexpress", name: "SaintéLyon — SaintExpress 44 km", sport: "run", category: "trail", month: 11, day: 29, location: "Sainte-Catherine / Lyon", country: "France", distanceKm: 44, elevationGainM: 1100 },
  { id: "trail-diagonale", name: "Grand Raid Réunion — Diagonale des Fous", sport: "run", category: "trail", month: 10, day: 15, location: "La Réunion", country: "France", distanceKm: 175, elevationGainM: 10150 },
  { id: "trail-templiers", name: "Festival des Templiers — Grand Trail", sport: "run", category: "trail", month: 10, day: 18, location: "Millau", country: "France", distanceKm: 80, elevationGainM: 3400 },
  { id: "trail-maxirace", name: "MaXi-Race du Lac d'Annecy", sport: "run", category: "trail", month: 5, day: 30, location: "Annecy", country: "France", distanceKm: 94, elevationGainM: 5200 },
  { id: "trail-marathon-annecy", name: "MaXi-Race — Marathon-Race", sport: "run", category: "trail", month: 5, day: 31, location: "Annecy", country: "France", distanceKm: 40, elevationGainM: 2500 },
  { id: "trail-mmb-42", name: "Marathon du Mont-Blanc 42 km", sport: "run", category: "trail", month: 6, day: 28, location: "Chamonix", country: "France", distanceKm: 42, elevationGainM: 2540 },
  { id: "trail-mmb-90", name: "90 km du Mont-Blanc", sport: "run", category: "trail", month: 6, day: 26, location: "Chamonix", country: "France", distanceKm: 92, elevationGainM: 6330 },
  { id: "trail-ecotrail-80", name: "EcoTrail Paris 80 km", sport: "run", category: "trail", month: 3, day: 21, location: "Saint-Quentin / Paris", country: "France", distanceKm: 80, elevationGainM: 1500 },
  { id: "trail-ecotrail-45", name: "EcoTrail Paris 45 km", sport: "run", category: "trail", month: 3, day: 21, location: "Versailles / Paris", country: "France", distanceKm: 45, elevationGainM: 900 },
  { id: "trail-echappee-belle", name: "L'Échappée Belle Intégrale", sport: "run", category: "trail", month: 8, day: 21, location: "Belledonne", country: "France", distanceKm: 149, elevationGainM: 11400, notes: "Alpin technique" },
  { id: "trail-grp-160", name: "Grand Raid des Pyrénées — Ultra 160", sport: "run", category: "trail", month: 8, day: 20, location: "Vielle-Aure", country: "France", distanceKm: 160, elevationGainM: 10000 },
  { id: "trail-grp-80", name: "Grand Raid des Pyrénées — Tour des Lacs", sport: "run", category: "trail", month: 8, day: 21, location: "Vielle-Aure", country: "France", distanceKm: 80, elevationGainM: 5000 },
  { id: "trail-ventoux", name: "Trail du Ventoux 46 km", sport: "run", category: "trail", month: 3, day: 8, location: "Bédoin", country: "France", distanceKm: 46, elevationGainM: 2200 },
  { id: "trail-ste-victoire", name: "Trail Sainte-Victoire 60 km", sport: "run", category: "trail", month: 4, day: 5, location: "Rousset", country: "France", distanceKm: 60, elevationGainM: 2900 },
  { id: "trail-restonica", name: "Restonica Trail by UTMB", sport: "run", category: "trail", month: 7, day: 3, location: "Corte (Corse)", country: "France", distanceKm: 69, elevationGainM: 4000 },
  { id: "trail-ultramarin", name: "Ultra Marin Golfe du Morbihan 175", sport: "run", category: "trail", month: 6, day: 26, location: "Vannes", country: "France", distanceKm: 175, elevationGainM: 1400, notes: "Ultra roulant côtier" },
  { id: "trail-monteynard", name: "Trail des Passerelles du Monteynard", sport: "run", category: "trail", month: 7, day: 12, location: "Treffort", country: "France", distanceKm: 65, elevationGainM: 3200 },
  { id: "trail-ut4m", name: "Ut4M 160 Xtrem", sport: "run", category: "trail", month: 7, day: 17, location: "Grenoble", country: "France", distanceKm: 169, elevationGainM: 11000 },
  { id: "trail-serre-poncon", name: "Grand Trail de Serre-Ponçon", sport: "run", category: "trail", month: 9, day: 19, location: "Embrun", country: "France", distanceKm: 60, elevationGainM: 3500 },
  { id: "trail-guerledan", name: "Trail de Guerlédan 65 km", sport: "run", category: "trail", month: 5, day: 24, location: "Bon-Repos", country: "France", distanceKm: 65, elevationGainM: 2100 },
  { id: "trail-lavaredo", name: "La Sportiva Lavaredo Ultra Trail", sport: "run", category: "trail", month: 6, day: 26, location: "Cortina d'Ampezzo", country: "Italie", distanceKm: 120, elevationGainM: 5800 },
  { id: "trail-zegama", name: "Zegama-Aizkorri Marathon", sport: "run", category: "trail", month: 5, day: 24, location: "Zegama", country: "Espagne", distanceKm: 42, elevationGainM: 2736 },
  { id: "trail-eiger", name: "Eiger Ultra Trail E101", sport: "run", category: "trail", month: 7, day: 18, location: "Grindelwald", country: "Suisse", distanceKm: 101, elevationGainM: 6700 },
  { id: "trail-verbier", name: "Trail Verbier Saint-Bernard (X-Alpine)", sport: "run", category: "trail", month: 7, day: 10, location: "Verbier", country: "Suisse", distanceKm: 140, elevationGainM: 9300 },
  { id: "trail-transgrancanaria", name: "Transgrancanaria Classic", sport: "run", category: "trail", month: 2, day: 20, location: "Grande Canarie", country: "Espagne", distanceKm: 126, elevationGainM: 6800 },

  // --- Cyclosportives ---
  { id: "cyclo-etape-tour", name: "L'Étape du Tour de France", sport: "bike", category: "cyclo", month: 7, day: 19, location: "Alpes / Pyrénées", country: "France", distanceKm: 145, elevationGainM: 4200, notes: "Étape reine" },
  { id: "cyclo-marmotte", name: "Marmotte Granfondo Alpes", sport: "bike", category: "cyclo", month: 6, day: 28, location: "Bourg-d'Oisans / Alpe d'Huez", country: "France", distanceKm: 174, elevationGainM: 5000 },
  { id: "cyclo-ardechoise", name: "L'Ardéchoise (Volcanique)", sport: "bike", category: "cyclo", month: 6, day: 13, location: "Saint-Félicien", country: "France", distanceKm: 176, elevationGainM: 3250 },
  { id: "cyclo-ariegeoise", name: "L'Ariégeoise XXL", sport: "bike", category: "cyclo", month: 6, day: 27, location: "Tarascon-sur-Ariège", country: "France", distanceKm: 165, elevationGainM: 4100 },
  { id: "cyclo-ventoux", name: "Granfondo Mont Ventoux", sport: "bike", category: "cyclo", month: 6, day: 7, location: "Vaison-la-Romaine", country: "France", distanceKm: 121, elevationGainM: 3600 },
  { id: "cyclo-trois-ballons", name: "Granfondo Les Trois Ballons", sport: "bike", category: "cyclo", month: 6, day: 6, location: "Ronchamp", country: "France", distanceKm: 178, elevationGainM: 4050 },
  { id: "cyclo-megeve", name: "Megève Mont-Blanc Cycling", sport: "bike", category: "cyclo", month: 6, day: 7, location: "Megève", country: "France", distanceKm: 140, elevationGainM: 3600 },
  { id: "cyclo-morzine", name: "Morzine Haut-Chablais", sport: "bike", category: "cyclo", month: 6, day: 14, location: "Morzine", country: "France", distanceKm: 150, elevationGainM: 3700 },
  { id: "cyclo-gfny-cannes", name: "GFNY Cannes", sport: "bike", category: "cyclo", month: 3, day: 29, location: "Cannes", country: "France", distanceKm: 112, elevationGainM: 2100 },
  { id: "cyclo-gfny-villard", name: "GFNY Villard-de-Lans", sport: "bike", category: "cyclo", month: 5, day: 24, location: "Villard-de-Lans", country: "France", distanceKm: 145, elevationGainM: 3200 },
  { id: "cyclo-corima", name: "La Corima Drôme Provençale", sport: "bike", category: "cyclo", month: 3, day: 22, location: "Montélimar", country: "France", distanceKm: 141, elevationGainM: 2100 },
  { id: "cyclo-roubaix", name: "Paris-Roubaix Challenge 170 km", sport: "bike", category: "cyclo", month: 4, day: 11, location: "Busigny / Roubaix", country: "France", distanceKm: 170, elevationGainM: 1200, notes: "Secteurs pavés" },
  { id: "cyclo-flandres", name: "We Ride Flanders (Tour des Flandres)", sport: "bike", category: "cyclo", month: 4, day: 4, location: "Audenarde", country: "Belgique", distanceKm: 177, elevationGainM: 2200, notes: "Monts flandriens" },
  { id: "cyclo-lbl", name: "Liège-Bastogne-Liège Challenge", sport: "bike", category: "cyclo", month: 4, day: 25, location: "Liège", country: "Belgique", distanceKm: 155, elevationGainM: 2900 },
  { id: "cyclo-dolomites", name: "Maratona dles Dolomites", sport: "bike", category: "cyclo", month: 7, day: 5, location: "La Villa", country: "Italie", distanceKm: 138, elevationGainM: 4230 },

  // --- Triathlons ---
  { id: "tri-ironman-nice", name: "IRONMAN France Nice", sport: "other", category: "triathlon", month: 6, day: 28, location: "Nice", country: "France", distanceKm: 226, elevationGainM: 2400 },
  { id: "tri-703-nice", name: "IRONMAN 70.3 Nice", sport: "other", category: "triathlon", month: 6, day: 28, location: "Nice", country: "France", distanceKm: 113, elevationGainM: 1300 },
  { id: "tri-703-aix", name: "IRONMAN 70.3 Aix-en-Provence", sport: "other", category: "triathlon", month: 5, day: 17, location: "Aix-en-Provence", country: "France", distanceKm: 113, elevationGainM: 1200 },
  { id: "tri-703-sables", name: "IRONMAN 70.3 Les Sables d'Olonne", sport: "other", category: "triathlon", month: 6, day: 21, location: "Les Sables d'Olonne", country: "France", distanceKm: 113, elevationGainM: 700 },
  { id: "tri-703-vichy", name: "IRONMAN 70.3 Vichy", sport: "other", category: "triathlon", month: 8, day: 23, location: "Vichy", country: "France", distanceKm: 113, elevationGainM: 900 },
  { id: "tri-tours", name: "IRONMAN Tours Métropole — Loire Valley", sport: "other", category: "triathlon", month: 6, day: 14, location: "Tours", country: "France", distanceKm: 226, elevationGainM: 1200 },
  { id: "tri-embrunman", name: "Embrunman", sport: "other", category: "triathlon", month: 8, day: 15, location: "Embrun", country: "France", distanceKm: 226, elevationGainM: 5000, notes: "Col d'Izoard" },
  { id: "tri-alpe-dhuez", name: "Triathlon de l'Alpe d'Huez (L)", sport: "other", category: "triathlon", month: 7, day: 30, location: "Alpe d'Huez", country: "France", distanceKm: 140, elevationGainM: 3200 },
  { id: "tri-gerardmer", name: "Triathlon de Gérardmer XL", sport: "other", category: "triathlon", month: 9, day: 5, location: "Gérardmer", country: "France", distanceKm: 115, elevationGainM: 1900 },
  { id: "tri-deauville", name: "Triathlon International de Deauville (L)", sport: "other", category: "triathlon", month: 6, day: 20, location: "Deauville", country: "France", distanceKm: 113, elevationGainM: 1100 },
  { id: "tri-royan", name: "Triathlon de Royan (L)", sport: "other", category: "triathlon", month: 9, day: 12, location: "Royan", country: "France", distanceKm: 113, elevationGainM: 650 },
  { id: "tri-natureman", name: "Natureman Verdon (L)", sport: "other", category: "triathlon", month: 10, day: 4, location: "Les Salles-sur-Verdon", country: "France", distanceKm: 113, elevationGainM: 1500 },
  { id: "tri-annecy", name: "Triathlon International d'Annecy (M)", sport: "other", category: "triathlon", month: 6, day: 28, location: "Annecy", country: "France", distanceKm: 51.5, elevationGainM: 600 },
  { id: "tri-roth", name: "DATEV Challenge Roth", sport: "other", category: "triathlon", month: 7, day: 5, location: "Roth", country: "Allemagne", distanceKm: 226, elevationGainM: 1500 },
  { id: "tri-barcelone", name: "IRONMAN Calella-Barcelona", sport: "other", category: "triathlon", month: 10, day: 4, location: "Calella", country: "Espagne", distanceKm: 226, elevationGainM: 900 },
];

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function nextUpcomingDate(month: number, day: number, refToday: string): string {
  const year = Number(refToday.slice(0, 4));
  const candidate = `${year}-${pad2(month)}-${pad2(day)}`;
  if (candidate >= refToday) return candidate;
  return `${year + 1}-${pad2(month)}-${pad2(day)}`;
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

  return filtered.slice(0, params.limit ?? 30);
}
