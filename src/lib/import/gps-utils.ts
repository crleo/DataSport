import type { WorkoutStreamsData } from "@/lib/schemas/workout";

export type RouteColorMetric = "pace" | "hr" | "power" | "grade";

export interface RoutePoint {
  index: number;
  tSec: number;
  lat: number;
  lon: number;
  distKm: number;
  hr: number | null;
  pace: number | null;
  power: number | null;
  elev: number | null;
  gradePct: number | null;
}

export interface RouteSegment {
  from: [number, number];
  to: [number, number];
  color: string;
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function extractGpsRoutePoints(
  streams: WorkoutStreamsData | null,
  maxPoints = 320
): RoutePoint[] {
  if (!streams?.lat || !streams?.lon || streams.t.length < 2) return [];
  const validIndices: number[] = [];
  for (let i = 0; i < streams.t.length; i++) {
    const la = streams.lat[i];
    const lo = streams.lon[i];
    if (
      typeof la === "number" &&
      typeof lo === "number" &&
      Number.isFinite(la) &&
      Number.isFinite(lo) &&
      Math.abs(la) <= 90 &&
      Math.abs(lo) <= 180
    ) {
      validIndices.push(i);
    }
  }
  if (validIndices.length < 2) return [];

  const stride = Math.max(1, Math.floor(validIndices.length / maxPoints));
  const out: RoutePoint[] = [];
  let cumDistM = 0;

  for (let k = 0; k < validIndices.length; k += stride) {
    const i = validIndices[k];
    const lat = streams.lat[i]!;
    const lon = streams.lon[i]!;
    const elev = streams.elev?.[i] ?? null;

    let gradePct: number | null = null;
    if (out.length > 0) {
      const prev = out[out.length - 1];
      const segM = haversineMeters(prev.lat, prev.lon, lat, lon);
      cumDistM += segM;
      if (segM >= 15 && prev.elev != null && elev != null) {
        gradePct = Math.max(-25, Math.min(25, ((elev - prev.elev) / segM) * 100));
      }
    }

    out.push({
      index: i,
      tSec: streams.t[i],
      lat,
      lon,
      distKm: Math.round((cumDistM / 1000) * 100) / 100,
      hr: streams.hr?.[i] ?? null,
      pace: streams.pace?.[i] ?? null,
      power: streams.power?.[i] ?? null,
      elev,
      gradePct,
    });
  }

  return out;
}

/** Maps a normalized ratio [0..1] (0=easy/flat, 1=hard/steep) to DataSport's 3-zone palette. */
export function ratioToZoneColor(ratio: number): string {
  const r = Math.max(0, Math.min(1, ratio));
  if (r < 0.42) return "#80c4a8"; // Z1 mint
  if (r < 0.74) return "#ebe0a8"; // Z2 butter
  return "#df8492"; // Z3 rose
}

export function buildColoredSegments(
  points: RoutePoint[],
  metric: RouteColorMetric
): RouteSegment[] {
  if (points.length < 2) return [];

  const vals = points
    .map((p) => {
      if (metric === "hr") return p.hr;
      if (metric === "power") return p.power;
      if (metric === "pace") return p.pace;
      return p.gradePct;
    })
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));

  const sorted = [...vals].sort((a, b) => a - b);
  const p10 = sorted[Math.floor(sorted.length * 0.1)] ?? 0;
  const p90 = sorted[Math.floor(sorted.length * 0.9)] ?? 1;
  const span = Math.max(0.001, p90 - p10);

  const segments: RouteSegment[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    const raw =
      metric === "hr"
        ? cur.hr
        : metric === "power"
          ? cur.power
          : metric === "pace"
            ? cur.pace
            : cur.gradePct;

    let color = "#c4b5fd";
    if (raw != null && Number.isFinite(raw) && sorted.length >= 4) {
      if (metric === "grade") {
        // -5%..+10% mapped cleanly
        color = raw > 4 ? "#df8492" : raw > 1.5 ? "#ebe0a8" : "#80c4a8";
      } else if (metric === "pace") {
        // lower pace sec/km = faster = hotter
        color = ratioToZoneColor(1 - (raw - p10) / span);
      } else {
        color = ratioToZoneColor((raw - p10) / span);
      }
    }

    segments.push({
      from: [prev.lat, prev.lon],
      to: [cur.lat, cur.lon],
      color,
    });
  }
  return segments;
}

export function extractKmMarkers(points: RoutePoint[]): Array<{ km: number; lat: number; lon: number }> {
  const markers: Array<{ km: number; lat: number; lon: number }> = [];
  let nextKm = 1;
  for (const p of points) {
    if (p.distKm >= nextKm) {
      markers.push({ km: nextKm, lat: p.lat, lon: p.lon });
      nextKm += 1;
    }
  }
  return markers;
}
