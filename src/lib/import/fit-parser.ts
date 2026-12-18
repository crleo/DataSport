import { Decoder, Stream } from "@garmin/fitsdk";
import { gunzipSync, unzipSync } from "fflate";
import { formatIsoDate } from "@/lib/date";
import { roundTo } from "@/lib/utils";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import { mapRawSport, type ParsedActivity } from "./types";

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

  // Gzip magic bytes 1f 8b or .gz extension
  if (lower.endsWith(".gz") || (buffer[0] === 0x1f && buffer[1] === 0x8b)) {
    const raw = gunzipSync(buffer);
    const innerName = lower.endsWith(".gz") ? filename.slice(0, -3) : "activity.fit";
    return unpackActivityBuffer(raw, innerName);
  }

  // Zip magic bytes PK (50 4b) or .zip extension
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
 * Parses a binary .fit file using @garmin/fitsdk.
 * Coros-tolerant: validates isFIT() but does NOT reject on checkIntegrity() CRC quirks;
 * only fails if no usable session or record messages are extracted.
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

  // Deliberately skip strict checkIntegrity() rejection (Coros CRC compatibility)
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

  // Build streams from recordMesgs
  const t: number[] = [];
  const hr: Array<number | null> = [];
  const power: Array<number | null> = [];
  const speed: Array<number | null> = [];
  const pace: Array<number | null> = [];
  const elev: Array<number | null> = [];
  const cadence: Array<number | null> = [];

  let firstTsMs: number | null = null;
  let lastTsMs: number | null = null;

  for (const r of records) {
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
    const cad = typeof r.cadence === "number" ? r.cadence : null;

    hr.push(h);
    power.push(p);
    speed.push(spd);
    pace.push(pc);
    elev.push(alt);
    cadence.push(cad);
  }

  const startDateObj =
    session.startTime instanceof Date
      ? session.startTime
      : firstTsMs != null
        ? new Date(firstTsMs)
        : new Date();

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
    typeof session.totalDistance === "number"
      ? roundTo(session.totalDistance, 1)
      : null;

  const elevationGainM =
    typeof session.totalAscent === "number"
      ? roundTo(session.totalAscent, 1)
      : null;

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

  const avgCadence =
    typeof session.avgCadence === "number" ? session.avgCadence : null;

  const caloriesKcal =
    typeof session.totalCalories === "number" ? session.totalCalories : null;

  const streams: WorkoutStreamsData | null =
    t.length > 1 ? { t, hr, power, speed, pace, elev, cadence } : null;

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
  };
}
