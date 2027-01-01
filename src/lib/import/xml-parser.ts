import { XMLParser } from "fast-xml-parser";
import { formatIsoDate } from "@/lib/date";
import { roundTo } from "@/lib/utils";
import type { WorkoutLapData, WorkoutStreamsData } from "@/lib/schemas/workout";
import {
  normalizeRunCadenceSpm,
  normalizeRunCadenceStreamSpm,
} from "@/lib/physiology/biomechanics";
import { mapRawSport, type ParsedActivity } from "./types";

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

function computeElevationGain(elevs: Array<number | null>): number {
  let gain = 0;
  let lastRef: number | null = null;
  for (const e of elevs) {
    if (e == null) continue;
    if (lastRef == null) {
      lastRef = e;
      continue;
    }
    const diff = e - lastRef;
    if (diff >= 1.5) {
      gain += diff;
      lastRef = e;
    } else if (diff <= -1.5) {
      lastRef = e;
    }
  }
  return roundTo(gain, 1);
}

/** Parses GPX 1.1 XML string into ParsedActivity. */
export function parseGpxXml(xml: string, fallbackTitle = "Sortie GPX"): ParsedActivity {
  const doc = xmlParser.parse(xml);
  const trk = toArray(doc?.gpx?.trk)[0];
  if (!trk) throw new Error("Fichier GPX sans trace (<trk>).");

  const title = typeof trk.name === "string" && trk.name.trim() ? trk.name.trim() : fallbackTitle;
  const sport = mapRawSport(trk.type ?? title);

  const pts = toArray(trk.trkseg).flatMap((seg) => toArray(seg?.trkpt));
  if (pts.length < 2) throw new Error("Trace GPX insuffisante (< 2 points).");

  const t: number[] = [];
  const hr: Array<number | null> = [];
  const power: Array<number | null> = [];
  const speed: Array<number | null> = [];
  const pace: Array<number | null> = [];
  const elev: Array<number | null> = [];
  const latArr: Array<number | null> = [];
  const lonArr: Array<number | null> = [];
  const cadence: Array<number | null> = [];

  let firstMs: number | null = null;
  let prevLat: number | null = null;
  let prevLon: number | null = null;
  let prevMs: number | null = null;
  let totalDist = 0;

  for (const pt of pts) {
    const lat = Number(pt["@_lat"]);
    const lon = Number(pt["@_lon"]);
    const ms = pt.time ? Date.parse(String(pt.time)) : NaN;
    const validMs = Number.isFinite(ms) ? ms : null;
    if (firstMs === null && validMs !== null) firstMs = validMs;

    const elapsed =
      validMs != null && firstMs != null ? Math.round((validMs - firstMs) / 1000) : t.length;
    t.push(elapsed);

    let segDist = 0;
    if (prevLat != null && prevLon != null && Number.isFinite(lat) && Number.isFinite(lon)) {
      segDist = haversineM(prevLat, prevLon, lat, lon);
      totalDist += segDist;
    }
    const dt = prevMs != null && validMs != null ? (validMs - prevMs) / 1000 : 1;
    const spd = dt > 0 && segDist > 0 ? roundTo(segDist / dt, 3) : null;
    speed.push(spd);
    pace.push(spd && spd > 0.5 ? roundTo(1000 / spd, 1) : null);

    const alt = pt.ele != null && Number.isFinite(Number(pt.ele)) ? roundTo(Number(pt.ele), 1) : null;
    elev.push(alt);
    latArr.push(Number.isFinite(lat) && Math.abs(lat) <= 90 ? roundTo(lat, 5) : null);
    lonArr.push(Number.isFinite(lon) && Math.abs(lon) <= 180 ? roundTo(lon, 5) : null);

    const ext = pt.extensions?.TrackPointExtension ?? pt.extensions ?? {};
    const h = Number(ext.hr ?? ext.heartRate);
    const p = Number(ext.power ?? pt.extensions?.power);
    const c = Number(ext.cad ?? ext.cadence);
    hr.push(Number.isFinite(h) && h > 30 ? h : null);
    power.push(Number.isFinite(p) && p >= 0 ? p : null);
    cadence.push(Number.isFinite(c) && c >= 0 ? c : null);

    prevLat = Number.isFinite(lat) ? lat : prevLat;
    prevLon = Number.isFinite(lon) ? lon : prevLon;
    prevMs = validMs ?? prevMs;
  }

  const startDate = firstMs != null ? new Date(firstMs) : new Date();
  const durationSec = Math.max(1, t[t.length - 1] ?? pts.length);
  const validHr = hr.filter((v): v is number => v != null);
  const validPow = power.filter((v): v is number => v != null);

  const finalCadence =
    sport === "run" ? normalizeRunCadenceStreamSpm(cadence) : cadence;
  const validCad = finalCadence.filter((v): v is number => v != null && v > 0);
  const avgCadence =
    validCad.length > 0
      ? roundTo(validCad.reduce((a, b) => a + b, 0) / validCad.length, 1)
      : null;

  const hasGps = latArr.some((v) => v != null) && lonArr.some((v) => v != null);
  const streams: WorkoutStreamsData = {
    t,
    hr,
    power,
    speed,
    pace,
    elev,
    ...(hasGps ? { lat: latArr, lon: lonArr } : {}),
    cadence: finalCadence,
  };
  return {
    sport,
    date: formatIsoDate(startDate),
    startedAt: startDate.toISOString(),
    title,
    durationSec,
    movingDurationSec: durationSec,
    distanceM: roundTo(totalDist, 1),
    elevationGainM: computeElevationGain(elev),
    avgHr: validHr.length ? roundTo(validHr.reduce((a, b) => a + b, 0) / validHr.length, 1) : null,
    maxHr: validHr.length ? Math.max(...validHr) : null,
    avgPowerW: validPow.length ? roundTo(validPow.reduce((a, b) => a + b, 0) / validPow.length, 1) : null,
    workKj:
      validPow.length > 0
        ? roundTo(((validPow.reduce((a, b) => a + b, 0) / validPow.length) * durationSec) / 1000, 1)
        : null,
    avgCadence,
    caloriesKcal: null,
    streams,
  };
}

/** Parses Garmin TCX XML string into ParsedActivity. */
export function parseTcxXml(xml: string, fallbackTitle = "Sortie TCX"): ParsedActivity {
  const doc = xmlParser.parse(xml);
  const activity = toArray(doc?.TrainingCenterDatabase?.Activities?.Activity)[0];
  if (!activity) throw new Error("Fichier TCX sans activité.");

  const sport = mapRawSport(activity["@_Sport"]);
  const laps = toArray(activity.Lap);
  const trackpoints = laps.flatMap((lap) =>
    toArray(lap?.Track).flatMap((tr) => toArray(tr?.Trackpoint))
  );

  const t: number[] = [];
  const hr: Array<number | null> = [];
  const power: Array<number | null> = [];
  const speed: Array<number | null> = [];
  const pace: Array<number | null> = [];
  const elev: Array<number | null> = [];
  const latArr: Array<number | null> = [];
  const lonArr: Array<number | null> = [];
  const cadence: Array<number | null> = [];

  let firstMs: number | null = null;
  let prevDist: number | null = null;
  let prevMs: number | null = null;

  for (const tp of trackpoints) {
    const ms = tp.Time ? Date.parse(String(tp.Time)) : NaN;
    const validMs = Number.isFinite(ms) ? ms : null;
    if (firstMs === null && validMs !== null) firstMs = validMs;
    t.push(validMs != null && firstMs != null ? Math.round((validMs - firstMs) / 1000) : t.length);

    const hVal = Number(tp.HeartRateBpm?.Value);
    hr.push(Number.isFinite(hVal) && hVal > 30 ? hVal : null);

    const pVal = Number(tp.Extensions?.TPX?.Watts);
    power.push(Number.isFinite(pVal) && pVal >= 0 ? pVal : null);

    const alt = Number(tp.AltitudeMeters);
    elev.push(Number.isFinite(alt) ? roundTo(alt, 1) : null);

    const tcxLat = Number(tp.Position?.LatitudeDegrees);
    const tcxLon = Number(tp.Position?.LongitudeDegrees);
    latArr.push(Number.isFinite(tcxLat) && Math.abs(tcxLat) <= 90 ? roundTo(tcxLat, 5) : null);
    lonArr.push(Number.isFinite(tcxLon) && Math.abs(tcxLon) <= 180 ? roundTo(tcxLon, 5) : null);

    const cad = Number(tp.Cadence ?? tp.Extensions?.TPX?.RunCadence);
    cadence.push(Number.isFinite(cad) && cad >= 0 ? cad : null);

    const dist = Number(tp.DistanceMeters);
    let spd: number | null = null;
    if (Number.isFinite(dist) && prevDist != null && prevMs != null && validMs != null && validMs > prevMs) {
      spd = roundTo(Math.max(0, dist - prevDist) / ((validMs - prevMs) / 1000), 3);
    }
    speed.push(spd);
    pace.push(spd && spd > 0.5 ? roundTo(1000 / spd, 1) : null);
    if (Number.isFinite(dist)) prevDist = dist;
    if (validMs != null) prevMs = validMs;
  }

  const startDate =
    activity.Id && Number.isFinite(Date.parse(String(activity.Id)))
      ? new Date(String(activity.Id))
      : firstMs != null
        ? new Date(firstMs)
        : new Date();

  const lapDur = laps.reduce((s, l) => s + (Number(l.TotalTimeSeconds) || 0), 0);
  const lapDist = laps.reduce((s, l) => s + (Number(l.DistanceMeters) || 0), 0);
  const lapCal = laps.reduce((s, l) => s + (Number(l.Calories) || 0), 0);

  let lapStartCursor = 0;
  const parsedLaps: WorkoutLapData[] = laps
    .map((l, idx) => {
      const dur = Math.round(Number(l.TotalTimeSeconds) || 0);
      const dist = Number(l.DistanceMeters) > 0 ? roundTo(Number(l.DistanceMeters), 1) : null;
      const startSec = lapStartCursor;
      lapStartCursor += Math.max(0, dur);
      const lHr = Number(l.AverageHeartRateBpm?.Value);
      const lMaxHr = Number(l.MaximumHeartRateBpm?.Value);
      const lCad = Number(l.Cadence);
      const lapAvgCad =
        Number.isFinite(lCad) && lCad > 0
          ? sport === "run"
            ? normalizeRunCadenceSpm(lCad)
            : roundTo(lCad, 1)
          : null;
      return {
        index: idx + 1,
        startSec,
        durationSec: dur,
        distanceM: dist,
        avgHr: Number.isFinite(lHr) && lHr > 30 ? roundTo(lHr, 0) : null,
        maxHr: Number.isFinite(lMaxHr) && lMaxHr > 30 ? roundTo(lMaxHr, 0) : null,
        avgPaceSecKm: dist && dist > 30 && dur > 0 ? roundTo((dur / dist) * 1000, 1) : null,
        avgPowerW: null,
        avgCadence: lapAvgCad,
        avgStrideLengthM: null,
        avgVerticalOscCm: null,
        avgVerticalRatioPct: null,
        avgGctMs: null,
        elevationGainM: null,
      };
    })
    .filter((l) => l.durationSec > 0);

  const durationSec = Math.max(1, Math.round(lapDur || t[t.length - 1] || 0));
  const validHr = hr.filter((v): v is number => v != null);
  const validPow = power.filter((v): v is number => v != null);
  const finalTcxCadence =
    sport === "run" ? normalizeRunCadenceStreamSpm(cadence) : cadence;
  const validTcxCad = finalTcxCadence.filter((v): v is number => v != null && v > 0);
  const avgCadence =
    validTcxCad.length > 0
      ? roundTo(validTcxCad.reduce((a, b) => a + b, 0) / validTcxCad.length, 1)
      : null;

  return {
    sport,
    date: formatIsoDate(startDate),
    startedAt: startDate.toISOString(),
    title: typeof activity.Notes === "string" && activity.Notes.trim() ? activity.Notes.trim() : fallbackTitle,
    durationSec,
    movingDurationSec: durationSec,
    distanceM: lapDist > 0 ? roundTo(lapDist, 1) : prevDist,
    elevationGainM: computeElevationGain(elev),
    avgHr: validHr.length ? roundTo(validHr.reduce((a, b) => a + b, 0) / validHr.length, 1) : null,
    maxHr: validHr.length ? Math.max(...validHr) : null,
    avgPowerW: validPow.length ? roundTo(validPow.reduce((a, b) => a + b, 0) / validPow.length, 1) : null,
    workKj:
      validPow.length > 0
        ? roundTo(((validPow.reduce((a, b) => a + b, 0) / validPow.length) * durationSec) / 1000, 1)
        : null,
    avgCadence,
    caloriesKcal: lapCal > 0 ? lapCal : null,
    streams:
      t.length > 1
        ? {
            t,
            hr,
            power,
            speed,
            pace,
            elev,
            ...(latArr.some((v) => v != null) && lonArr.some((v) => v != null)
              ? { lat: latArr, lon: lonArr }
              : {}),
            cadence: finalTcxCadence,
            ...(parsedLaps.length > 0 ? { laps: parsedLaps } : {}),
          }
        : null,
  };
}
