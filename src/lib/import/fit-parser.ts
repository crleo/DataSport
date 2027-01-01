import { Decoder, Stream } from "@garmin/fitsdk";
import { gunzipSync, unzipSync } from "fflate";
import { formatIsoDate } from "@/lib/date";
import { roundTo } from "@/lib/utils";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutLapData, WorkoutStreamsData } from "@/lib/schemas/workout";
import {
  normalizeRunCadenceSpm,
  normalizeRunCadenceStreamSpm,
} from "@/lib/physiology/biomechanics";
import { mapRawSport, type ParsedActivity, type SessionDynamicsSummary } from "./types";

function defaultTitleForSport(sport: SportType, dateStr: string): string {
  const labels: Record<SportType, string> = {
    run: "Sortie Course à pied",
    bike: "Sortie Vélo",
    swim: "Séance Natation",
    strength: "Séance Musculation",
    mobility: "Séance Mobilité",
    other: "Séance Sport",
  };
  return `${labels[sport]} (${dateStr})`;
}

function isUsableFilenameTitle(name: string | undefined): name is string {
  if (!name) return false;
  const clean = name.trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();
  if (
    lower === "coros-activity" ||
    lower === "activity" ||
    lower === "workout" ||
    lower === "file" ||
    /^\d{6,}$/.test(clean)
  ) {
    return false;
  }
  return true;
}

function normalizeStepLengthM(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return null;
  // FIT step_length is in mm (e.g. 1180 -> 1.18m); guard if already in meters
  const m = raw > 10 ? raw / 1000 : raw;
  return m >= 0.4 && m <= 2.8 ? roundTo(m, 3) : null;
}

function normalizeVertOscCm(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return null;
  // FIT vertical_oscillation is in mm (e.g. 85 -> 8.5cm)
  const cm = raw > 25 ? raw / 10 : raw;
  return cm >= 2 && cm <= 22 ? roundTo(cm, 2) : null;
}

function normalizeVertRatioPct(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return null;
  return raw >= 2 && raw <= 20 ? roundTo(raw, 2) : null;
}

function normalizeGctMs(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return null;
  return raw >= 110 && raw <= 450 ? Math.round(raw) : null;
}

function normalizeBalancePct(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  // FIT left_right_balance can have high bit 0x80 (128) set for right-contribution flag
  let val = raw;
  if (val > 128 && val <= 255) val = val - 128;
  else if (val > 100 && val <= 128) return null;
  return val >= 35 && val <= 65 ? roundTo(val, 1) : null;
}

export interface UnpackedFile {
  filename: string;
  buffer: Uint8Array;
  kind: "fit" | "gpx" | "tcx";
}

/** Transparently unpacks .fit.gz and .zip archives into a single activity file. */
export function unpackActivityBuffer(
  buffer: Uint8Array,
  filename: string
): UnpackedFile {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".gz") || (buffer[0] === 0x1f && buffer[1] === 0x8b)) {
    const raw = gunzipSync(buffer);
    const innerName = lower.endsWith(".gz") ? filename.slice(0, -3) : "activity.fit";
    return unpackActivityBuffer(raw, innerName);
  }

  if (lower.endsWith(".zip") || (buffer[0] === 0x50 && buffer[1] === 0x4b)) {
    const entries = unzipSync(buffer);
    const candidate = Object.keys(entries).find((k) =>
      /\.(fit|gpx|tcx)$/i.test(k)
    );
    if (!candidate) {
      throw new Error("Archive ZIP sans fichier .fit, .gpx ou .tcx.");
    }
    return unpackActivityBuffer(entries[candidate], candidate);
  }

  if (lower.endsWith(".gpx")) return { filename, buffer, kind: "gpx" };
  if (lower.endsWith(".tcx")) return { filename, buffer, kind: "tcx" };
  return { filename, buffer, kind: "fit" };
}

/**
 * Parses a binary .fit file using @garmin/fitsdk, extracting full telemetry,
 * running/cycling biomechanics (stride, vertical ratio, GCT, balance), and watch laps.
 */
export function parseFitBuffer(
  buffer: Uint8Array,
  fallbackTitle = "Séance importée"
): ParsedActivity {
  const stream = Stream.fromByteArray(Array.from(buffer));
  const decoder = new Decoder(stream);

  if (!decoder.isFIT()) {
    throw new Error("Fichier binaire non reconnu comme un fichier FIT valide.");
  }

  const { messages } = decoder.read({
    applyScaleAndOffset: true,
    expandSubFields: true,
    expandComponents: true,
    convertTypesToStrings: true,
    convertDateTimesToDates: true,
    mergeHeartRates: true,
  });

  const sessions = (messages?.sessionMesgs ?? []) as Array<Record<string, unknown>>;
  const records = (messages?.recordMesgs ?? []) as Array<Record<string, unknown>>;
  const lapMesgs = (messages?.lapMesgs ?? []) as Array<Record<string, unknown>>;
  const workoutMesgs = (messages?.workoutMesgs ?? []) as Array<Record<string, unknown>>;
  const sportMesgs = (messages?.sportMesgs ?? []) as Array<Record<string, unknown>>;

  if (sessions.length === 0 && records.length === 0) {
    throw new Error("Aucune donnée de séance exploitable dans ce fichier FIT.");
  }

  const session = sessions[0] ?? {};
  const sport = mapRawSport(
    (session.sport as string | undefined) ??
      (session.subSport as string | undefined)
  );

  const t: number[] = [];
  const hr: Array<number | null> = [];
  const power: Array<number | null> = [];
  const speed: Array<number | null> = [];
  const pace: Array<number | null> = [];
  const elev: Array<number | null> = [];
  const lat: Array<number | null> = [];
  const lon: Array<number | null> = [];
  const cadence: Array<number | null> = [];
  const strideLengthM: Array<number | null> = [];
  const verticalOscCm: Array<number | null> = [];
  const verticalRatioPct: Array<number | null> = [];
  const gctMs: Array<number | null> = [];
  const gctBalancePct: Array<number | null> = [];
  const lrBalancePct: Array<number | null> = [];
  const tempC: Array<number | null> = [];

  let firstTsMs: number | null = null;
  let lastTsMs: number | null = null;

  const rawCadenceStream: Array<number | null> = records.map((r) => {
    const frac = typeof r.fractionalCadence === "number" ? r.fractionalCadence : 0;
    return typeof r.cadence === "number" && r.cadence > 0 ? r.cadence + frac : null;
  });
  const normalizedRunCadStream =
    sport === "run" ? normalizeRunCadenceStreamSpm(rawCadenceStream) : null;

  for (let idx = 0; idx < records.length; idx++) {
    const r = records[idx];
    const ts = r.timestamp instanceof Date ? r.timestamp.getTime() : null;
    if (ts != null) {
      if (firstTsMs === null) firstTsMs = ts;
      lastTsMs = ts;
    }
    const elapsed = ts != null && firstTsMs != null ? Math.round((ts - firstTsMs) / 1000) : t.length;
    t.push(elapsed);

    const h = typeof r.heartRate === "number" && r.heartRate > 30 ? r.heartRate : null;
    const p = typeof r.power === "number" && r.power >= 0 ? r.power : null;
    const rawSpd =
      typeof r.enhancedSpeed === "number"
        ? r.enhancedSpeed
        : typeof r.speed === "number"
          ? r.speed
          : null;
    const spd = rawSpd != null && rawSpd >= 0 ? roundTo(rawSpd, 3) : null;
    const pc = spd != null && spd > 0.5 ? roundTo(1000 / spd, 1) : null;
    const alt =
      typeof r.enhancedAltitude === "number"
        ? roundTo(r.enhancedAltitude, 1)
        : typeof r.altitude === "number"
          ? roundTo(r.altitude, 1)
          : null;

    const rawCad = rawCadenceStream[idx];
    const cad =
      sport === "run"
        ? (normalizedRunCadStream?.[idx] ?? null)
        : rawCad != null
          ? roundTo(rawCad, 1)
          : null;

    const nativeStride = normalizeStepLengthM(r.stepLength);
    const computedStride =
      nativeStride == null && sport === "run" && spd != null && spd > 1.0 && cad != null && cad >= 110
        ? roundTo(spd / (cad / 60), 3)
        : null;
    const stride =
      nativeStride ?? (computedStride != null && computedStride >= 0.45 && computedStride <= 2.6 ? computedStride : null);

    const osc = normalizeVertOscCm(r.verticalOscillation);
    const nativeVr = normalizeVertRatioPct(r.verticalRatio);
    const vr =
      nativeVr ??
      (osc != null && stride != null && stride > 0 ? roundTo((osc / (stride * 100)) * 100, 2) : null);

    const gct = normalizeGctMs(r.stanceTime);
    const gctBal = normalizeBalancePct(r.stanceTimeBalance);
    const lrBal = normalizeBalancePct(r.leftRightBalance);
    const temp = typeof r.temperature === "number" && r.temperature > -30 && r.temperature < 60 ? r.temperature : null;

    const toDeg = (raw: unknown, maxAbs: number): number | null => {
      if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
      const deg = Math.abs(raw) > maxAbs ? (raw * 180) / 2147483648 : raw;
      return Math.abs(deg) <= maxAbs && deg !== 0 ? roundTo(deg, 5) : null;
    };
    const ptLat = toDeg(r.positionLat, 90);
    const ptLon = toDeg(r.positionLong, 180);

    hr.push(h);
    power.push(p);
    speed.push(spd);
    pace.push(pc);
    elev.push(alt);
    lat.push(ptLat);
    lon.push(ptLon);
    cadence.push(cad);
    strideLengthM.push(stride);
    verticalOscCm.push(osc);
    verticalRatioPct.push(vr);
    gctMs.push(gct);
    gctBalancePct.push(gctBal);
    lrBalancePct.push(lrBal);
    tempC.push(temp);
  }

  const startDateObj =
    session.startTime instanceof Date
      ? session.startTime
      : firstTsMs != null
        ? new Date(firstTsMs)
        : new Date();

  const startMs = startDateObj.getTime();
  const laps: WorkoutLapData[] = lapMesgs
    .map((lap, idx) => {
      const dur =
        typeof lap.totalTimerTime === "number"
          ? Math.round(lap.totalTimerTime)
          : typeof lap.totalElapsedTime === "number"
            ? Math.round(lap.totalElapsedTime)
            : 0;
      const dist = typeof lap.totalDistance === "number" ? roundTo(lap.totalDistance, 1) : null;
      const lapStartSec =
        lap.startTime instanceof Date ? Math.max(0, Math.round((lap.startTime.getTime() - startMs) / 1000)) : 0;
      const lapRawCad =
        typeof lap.avgRunningCadence === "number"
          ? lap.avgRunningCadence + (typeof lap.avgFractionalCadence === "number" ? lap.avgFractionalCadence : 0)
          : typeof lap.avgCadence === "number"
            ? lap.avgCadence + (typeof lap.avgFractionalCadence === "number" ? lap.avgFractionalCadence : 0)
            : null;
      const lapCad = sport === "run" ? normalizeRunCadenceSpm(lapRawCad) : lapRawCad != null ? roundTo(lapRawCad, 1) : null;
      const lapPace = dist && dist > 30 && dur > 0 ? roundTo((dur / dist) * 1000, 1) : null;
      const lapNativeStride = normalizeStepLengthM(lap.avgStepLength);
      const lapStride =
        lapNativeStride ??
        (sport === "run" && dist && dur > 0 && lapCad && lapCad >= 110
          ? roundTo((dist / dur) / (lapCad / 60), 2)
          : null);

      return {
        index: idx + 1,
        startSec: lapStartSec,
        durationSec: dur,
        distanceM: dist,
        avgHr: typeof lap.avgHeartRate === "number" ? lap.avgHeartRate : null,
        maxHr: typeof lap.maxHeartRate === "number" ? lap.maxHeartRate : null,
        avgPaceSecKm: lapPace,
        avgPowerW: typeof lap.avgPower === "number" ? Math.round(lap.avgPower) : null,
        avgCadence: lapCad,
        avgStrideLengthM: lapStride,
        avgVerticalOscCm: normalizeVertOscCm(lap.avgVerticalOscillation),
        avgVerticalRatioPct: normalizeVertRatioPct(lap.avgVerticalRatio),
        avgGctMs: normalizeGctMs(lap.avgStanceTime),
        elevationGainM: typeof lap.totalAscent === "number" ? Math.round(lap.totalAscent) : null,
      };
    })
    .filter((l) => l.durationSec > 0);

  const durationSec = Math.round(
    typeof session.totalTimerTime === "number"
      ? session.totalTimerTime
      : typeof session.totalElapsedTime === "number"
        ? session.totalElapsedTime
        : firstTsMs != null && lastTsMs != null
          ? Math.max(1, (lastTsMs - firstTsMs) / 1000)
          : t.length
  );

  const movingDurationSec =
    typeof session.totalMovingTime === "number"
      ? Math.round(session.totalMovingTime)
      : durationSec;

  const distanceM =
    typeof session.totalDistance === "number" ? roundTo(session.totalDistance, 1) : null;
  const elevationGainM =
    typeof session.totalAscent === "number" ? roundTo(session.totalAscent, 1) : null;

  const validHr = hr.filter((v): v is number => v != null);
  const avgHr =
    typeof session.avgHeartRate === "number"
      ? session.avgHeartRate
      : validHr.length > 0
        ? roundTo(validHr.reduce((a, b) => a + b, 0) / validHr.length, 1)
        : null;
  const maxHr =
    typeof session.maxHeartRate === "number"
      ? session.maxHeartRate
      : validHr.length > 0
        ? Math.max(...validHr)
        : null;

  const validPow = power.filter((v): v is number => v != null);
  const avgPowerW =
    typeof session.avgPower === "number"
      ? session.avgPower
      : validPow.length > 0
        ? roundTo(validPow.reduce((a, b) => a + b, 0) / validPow.length, 1)
        : null;

  const workKj =
    typeof session.totalWork === "number"
      ? roundTo(session.totalWork / 1000, 1)
      : avgPowerW != null && durationSec > 0
        ? roundTo((avgPowerW * durationSec) / 1000, 1)
        : null;

  const sessionRawCad =
    typeof session.avgRunningCadence === "number"
      ? session.avgRunningCadence + (typeof session.avgFractionalCadence === "number" ? session.avgFractionalCadence : 0)
      : typeof session.avgCadence === "number"
        ? session.avgCadence + (typeof session.avgFractionalCadence === "number" ? session.avgFractionalCadence : 0)
        : null;
  const validStreamCad = cadence.filter((v): v is number => v != null && v > 0);
  const streamAvgCad =
    validStreamCad.length > 0
      ? roundTo(validStreamCad.reduce((a, b) => a + b, 0) / validStreamCad.length, 1)
      : null;
  const avgCadence =
    sport === "run"
      ? (normalizeRunCadenceSpm(sessionRawCad) ?? streamAvgCad)
      : sessionRawCad != null
        ? roundTo(sessionRawCad, 1)
        : streamAvgCad;

  const caloriesKcal =
    typeof session.totalCalories === "number" ? session.totalCalories : null;

  const rawTotalStrides =
    sport === "run"
      ? typeof session.totalStrides === "number" && session.totalStrides > 0
        ? Math.round(session.totalStrides)
        : typeof session.totalCycles === "number" && session.totalCycles > 0
          ? Math.round(session.totalCycles)
          : null
      : null;

  const sessionDynamics: SessionDynamicsSummary = {
    avgStepLengthM: normalizeStepLengthM(session.avgStepLength),
    avgVerticalOscCm: normalizeVertOscCm(session.avgVerticalOscillation),
    avgVerticalRatioPct: normalizeVertRatioPct(session.avgVerticalRatio),
    avgGctMs: normalizeGctMs(session.avgStanceTime),
    avgGctBalancePct: normalizeBalancePct(session.avgStanceTimeBalance),
    avgLrBalancePct: normalizeBalancePct(session.leftRightBalance),
    avgTempC: typeof session.avgTemperature === "number" ? roundTo(session.avgTemperature, 1) : null,
    totalStrides: rawTotalStrides,
  };

  const hasAny = (arr: Array<number | null>) => arr.some((v) => v != null);
  const streams: WorkoutStreamsData | null =
    t.length > 1
      ? {
          t,
          hr,
          power,
          speed,
          pace,
          elev,
          ...(hasAny(lat) && hasAny(lon) ? { lat, lon } : {}),
          cadence,
          ...(hasAny(strideLengthM) ? { strideLengthM } : {}),
          ...(hasAny(verticalOscCm) ? { verticalOscCm } : {}),
          ...(hasAny(verticalRatioPct) ? { verticalRatioPct } : {}),
          ...(hasAny(gctMs) ? { gctMs } : {}),
          ...(hasAny(gctBalancePct) ? { gctBalancePct } : {}),
          ...(hasAny(lrBalancePct) ? { lrBalancePct } : {}),
          ...(hasAny(tempC) ? { tempC } : {}),
          ...(laps.length > 0 ? { laps } : {}),
        }
      : null;

  const dateStr = formatIsoDate(startDateObj);
  const embeddedTitle = [
    workoutMesgs[0]?.wktName,
    session.sportProfileName,
    sportMesgs[0]?.name,
  ].find((v): v is string => typeof v === "string" && v.trim().length > 0);

  const resolvedTitle = embeddedTitle
    ? embeddedTitle.trim()
    : isUsableFilenameTitle(fallbackTitle)
      ? fallbackTitle.trim()
      : defaultTitleForSport(sport, dateStr);

  return {
    sport,
    date: dateStr,
    startedAt: startDateObj.toISOString(),
    title: resolvedTitle,
    durationSec,
    movingDurationSec,
    distanceM,
    elevationGainM,
    avgHr,
    maxHr,
    avgPowerW,
    workKj,
    avgCadence,
    caloriesKcal,
    streams,
    sessionDynamics,
  };
}
