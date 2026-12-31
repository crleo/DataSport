import { XMLParser } from "fast-xml-parser";
import type { AthleteProfileRow } from "@/db/schema";
import { minettiGradeMultiplier } from "@/lib/physiology/metrics";
import { clamp, roundTo } from "@/lib/utils";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
});

function toArray<T>(val: T | T[] | undefined | null): T[] {
  if (val == null) return [];
  return Array.isArray(val) ? val : [val];
}

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface RaceProfilePoint {
  km: number;
  ele: number;
  lat?: number;
  lon?: number;
}

export interface RaceKmSplit {
  kmIndex: number;
  distKm: number;
  elevGainM: number;
  elevLossM: number;
  avgGradePct: number;
  targetPaceSecKm: number;
  targetPowerW: number | null;
  splitSec: number;
  cumSec: number;
}

export interface RaceNutritionPlan {
  carbsGPerHour: number;
  hydrationMlPerHour: number;
  totalCarbsG: number;
  totalHydrationMl: number;
  gelsCount25g: number;
  bottlesCount500ml: number;
  schedule: Array<{ timeMin: number; kmApprox: number; intake: string }>;
}

export interface ComputedRacePlan {
  distanceM: number;
  elevationGainM: number;
  elevationLossM: number;
  targetTimeSec: number;
  profilePoints: RaceProfilePoint[];
  splits: RaceKmSplit[];
  nutritionPlan: RaceNutritionPlan;
}

export function buildGpxRacePlan(params: {
  gpxXml: string;
  sport: "run" | "bike";
  targetTier: "comfort" | "realistic" | "ambitious";
  pacingStrategy: "even_effort" | "negative_split" | "conservative_finish";
  carbsGPerHour: number;
  hydrationMlPerHour: number;
  profile: AthleteProfileRow;
}): ComputedRacePlan {
  const {
    gpxXml,
    sport,
    targetTier,
    pacingStrategy,
    carbsGPerHour,
    hydrationMlPerHour,
    profile,
  } = params;

  const doc = xmlParser.parse(gpxXml);
  const trkPts = toArray(doc?.gpx?.trk).flatMap((trk) =>
    toArray(trk?.trkseg).flatMap((seg) => toArray(seg?.trkpt))
  );
  const rtePts = toArray(doc?.gpx?.rte).flatMap((rte) => toArray(rte?.rtept));
  const rawPts = trkPts.length >= 2 ? trkPts : rtePts;

  if (rawPts.length < 2) {
    throw new Error("Fichier GPX invalide : au moins 2 points GPS requis.");
  }

  // Extract cumulative distance, elevation & GPS coordinates
  const points: Array<{ distM: number; ele: number; lat: number; lon: number }> = [];
  let cumDist = 0;
  let prevLat: number | null = null;
  let prevLon: number | null = null;
  let gain = 0;
  let loss = 0;
  let lastEleRef: number | null = null;

  for (const pt of rawPts) {
    const lat = Number(pt["@_lat"]);
    const lon = Number(pt["@_lon"]);
    const ele: number = Number.isFinite(Number(pt.ele)) ? Number(pt.ele) : (lastEleRef ?? 0);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;

    if (prevLat != null && prevLon != null) {
      cumDist += haversineM(prevLat, prevLon, lat, lon);
    }
    if (lastEleRef != null) {
      const diff = ele - lastEleRef;
      if (diff >= 1.5) {
        gain += diff;
        lastEleRef = ele;
      } else if (diff <= -1.5) {
        loss += Math.abs(diff);
        lastEleRef = ele;
      }
    } else {
      lastEleRef = ele;
    }

    points.push({ distM: cumDist, ele, lat: roundTo(lat, 5), lon: roundTo(lon, 5) });
    prevLat = lat;
    prevLon = lon;
  }

  const totalDistM = Math.max(100, cumDist);
  const totalKm = totalDistM / 1000;

  // Subsample elevation & GPS profile to ~160 points
  const stride = Math.max(1, Math.floor(points.length / 160));
  const profilePoints: RaceProfilePoint[] = [];
  for (let i = 0; i < points.length; i += stride) {
    profilePoints.push({
      km: roundTo(points[i].distM / 1000, 2),
      ele: roundTo(points[i].ele, 1),
      lat: points[i].lat,
      lon: points[i].lon,
    });
  }

  // Build km-by-km segments
  const kmCount = Math.max(1, Math.ceil(totalKm));
  const rawSegments: Array<{
    kmIndex: number;
    distKm: number;
    elevGainM: number;
    elevLossM: number;
    avgGrade: number;
  }> = [];

  for (let k = 0; k < kmCount; k++) {
    const startM = k * 1000;
    const endM = Math.min(totalDistM, (k + 1) * 1000);
    const segDistM = Math.max(10, endM - startM);
    const inSeg = points.filter((p) => p.distM >= startM && p.distM <= endM);
    let segGain = 0;
    let segLoss = 0;
    for (let i = 1; i < inSeg.length; i++) {
      const d = inSeg[i].ele - inSeg[i - 1].ele;
      if (d > 0) segGain += d;
      else segLoss += Math.abs(d);
    }
    const netElev =
      inSeg.length >= 2 ? inSeg[inSeg.length - 1].ele - inSeg[0].ele : 0;
    rawSegments.push({
      kmIndex: k + 1,
      distKm: roundTo(segDistM / 1000, 2),
      elevGainM: roundTo(segGain, 0),
      elevLossM: roundTo(segLoss, 0),
      avgGrade: clamp(netElev / segDistM, -0.25, 0.25),
    });
  }

  // Estimate baseline flat pace/power from thresholds + distance + target tier
  const tierMult =
    targetTier === "ambitious" ? 0.94 : targetTier === "comfort" ? 1.08 : 1.0;

  let baseRunPaceSecKm = profile.runLt2PaceSec;
  if (sport === "run") {
    // Riegel-like distance scaling relative to ~10km threshold effort
    const distFactor = totalKm <= 10 ? 1.02 : (totalKm / 10) ** 0.065;
    baseRunPaceSecKm = profile.runLt2PaceSec * distFactor * tierMult;
  }

  const baseBikePowerW = Math.round(
    profile.bikeLt2Watts *
      (totalKm > 90 ? 0.74 : totalKm > 45 ? 0.82 : 0.9) *
      (targetTier === "ambitious" ? 1.06 : targetTier === "comfort" ? 0.91 : 1.0)
  );

  // Strategy progression across race (0..1)
  const strategyFactor = (frac: number): number => {
    if (pacingStrategy === "negative_split") return 1.03 - 0.06 * frac; // faster second half
    if (pacingStrategy === "conservative_finish") return 0.97 + 0.06 * frac; // steady-conservative finish
    return 1.0; // even_effort
  };

  const splits: RaceKmSplit[] = [];
  let cumSec = 0;

  for (const seg of rawSegments) {
    const progress = (seg.kmIndex - 0.5) / kmCount;
    const strat = strategyFactor(progress);
    let paceSecKm: number;
    let powerW: number | null = null;

    if (sport === "run") {
      const gradeMult = minettiGradeMultiplier(seg.avgGrade);
      paceSecKm = Math.round(baseRunPaceSecKm * gradeMult * strat);
    } else {
      // Bike physics approximation (gravity + aero + rolling resistance)
      const mass = profile.weightKg + 9; // athlete + bike
      powerW = Math.round(baseBikePowerW / strat);
      // Approximate speed (m/s) solving P = m*g*v*(grade + Crr) + 0.5*rho*CdA*v^3
      let v = 8.5;
      for (let it = 0; it < 10; it++) {
        const slopeTerm = Math.max(0.002, seg.avgGrade + 0.0045);
        const f = mass * 9.81 * slopeTerm * v + 0.5 * 1.225 * 0.32 * v ** 3 - powerW;
        const df = mass * 9.81 * slopeTerm + 1.5 * 1.225 * 0.32 * v ** 2;
        v = clamp(v - f / df, 2.2, 16.5);
      }
      paceSecKm = Math.round(1000 / v);
    }

    const splitSec = Math.round(paceSecKm * seg.distKm);
    cumSec += splitSec;
    splits.push({
      kmIndex: seg.kmIndex,
      distKm: seg.distKm,
      elevGainM: seg.elevGainM,
      elevLossM: seg.elevLossM,
      avgGradePct: roundTo(seg.avgGrade * 100, 1),
      targetPaceSecKm: paceSecKm,
      targetPowerW: powerW,
      splitSec,
      cumSec,
    });
  }

  const hours = cumSec / 3600;
  const totalCarbsG = Math.round(carbsGPerHour * hours);
  const totalHydrationMl = Math.round(hydrationMlPerHour * hours);
  const gelsCount25g = Math.max(0, Math.round(totalCarbsG / 25));
  const bottlesCount500ml = Math.max(1, Math.ceil(totalHydrationMl / 500));

  const schedule: RaceNutritionPlan["schedule"] = [];
  const totalMin = Math.floor(cumSec / 60);
  for (let m = 30; m <= totalMin - 10; m += 30) {
    const splitAtTime = splits.find((s) => s.cumSec >= m * 60) ?? splits[splits.length - 1];
    const halfHourCarbs = Math.round(carbsGPerHour / 2);
    const halfHourMl = Math.round(hydrationMlPerHour / 2);
    schedule.push({
      timeMin: m,
      kmApprox: splitAtTime.kmIndex,
      intake: `${halfHourCarbs}g glucides (1 gel / boisson) + ${halfHourMl} ml`,
    });
  }

  return {
    distanceM: roundTo(totalDistM, 1),
    elevationGainM: roundTo(gain, 0),
    elevationLossM: roundTo(loss, 0),
    targetTimeSec: cumSec,
    profilePoints,
    splits,
    nutritionPlan: {
      carbsGPerHour,
      hydrationMlPerHour,
      totalCarbsG,
      totalHydrationMl,
      gelsCount25g,
      bottlesCount500ml,
      schedule,
    },
  };
}
