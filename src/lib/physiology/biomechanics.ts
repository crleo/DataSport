import type { SportType } from "@/lib/schemas/settings";
import type {
  WorkoutBiomechanicsData,
  WorkoutDurabilityData,
  WorkoutEconomyData,
  WorkoutLapData,
  WorkoutStreamsData,
  ZoneKey,
} from "@/lib/schemas/workout";
import type { SessionDynamicsSummary } from "@/lib/import/types";
import { clamp, roundTo } from "@/lib/utils";

/**
 * Converts single-leg running/trail cadence (20..118 rpm, including slow uphill hiking)
 * into full steps/min (spm). Values already in 119..250 spm are preserved.
 */
export function normalizeRunCadenceSpm(raw: number | null | undefined): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 20) return null;
  if (raw <= 118) return roundTo(raw * 2, 1);
  if (raw <= 250) return roundTo(raw, 1);
  return null;
}

/**
 * Normalizes an entire running/trail cadence stream to full steps/min (spm) using
 * stream-level P90 scale detection. Prevents double-multiplying low-cadence uphill
 * walking samples (e.g. 90-115 spm) in streams that are already expressed in full spm.
 */
export function normalizeRunCadenceStreamSpm(
  raw: Array<number | null> | undefined
): Array<number | null> {
  if (!raw || raw.length === 0) return [];
  const valid: number[] = [];
  for (const v of raw) {
    if (typeof v === "number" && Number.isFinite(v) && v >= 20 && v <= 250) {
      valid.push(v);
    }
  }
  if (valid.length === 0) return raw.map(() => null);

  valid.sort((a, b) => a - b);
  const p90 = valid[Math.min(valid.length - 1, Math.floor(valid.length * 0.9))];
  const isSingleLeg = p90 <= 118;

  return raw.map((v) => {
    if (typeof v !== "number" || !Number.isFinite(v)) return null;
    if (isSingleLeg) {
      return v >= 20 && v <= 125 ? roundTo(v * 2, 1) : null;
    }
    return v >= 40 && v <= 250 ? roundTo(v, 1) : null;
  });
}

function avgValid(arr: Array<number | null | undefined> | undefined, min = -Infinity, max = Infinity): number | null {
  if (!arr || arr.length === 0) return null;
  let sum = 0;
  let count = 0;
  for (const v of arr) {
    if (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max) {
      sum += v;
      count += 1;
    }
  }
  return count > 0 ? sum / count : null;
}

function pctChange(first: number | null, second: number | null): number | null {
  if (first == null || second == null || first === 0) return null;
  return roundTo(((second - first) / Math.abs(first)) * 100, 1);
}

/** Computes dominant 3-zone key from zone seconds. */
export function resolveDominantZone(zoneSec: { z1: number; z2: number; z3: number }): ZoneKey | undefined {
  const total = zoneSec.z1 + zoneSec.z2 + zoneSec.z3;
  if (total <= 0) return undefined;
  const z3Pct = zoneSec.z3 / total;
  const z2Pct = zoneSec.z2 / total;
  if (z3Pct >= 0.15) return "Z3";
  if (z2Pct >= 0.25) return "Z2";
  return "Z1";
}

/** Derives per-sample stride length stream (m) from native FIT or speed/cadence. */
export function deriveStrideStreamM(
  streams: WorkoutStreamsData | null | undefined,
  sport: SportType
): { values: Array<number | null>; source: "fit" | "computed" | "none" } {
  if (!streams || sport !== "run") return { values: [], source: "none" };
  if (streams.strideLengthM?.some((v) => typeof v === "number" && v > 0.3 && v < 3.0)) {
    return { values: streams.strideLengthM, source: "fit" };
  }
  if (!streams.speed || !streams.cadence) return { values: [], source: "none" };

  const normalizedCad = normalizeRunCadenceStreamSpm(streams.cadence);
  const out: Array<number | null> = [];
  let found = false;
  for (let i = 0; i < streams.t.length; i++) {
    const spd = streams.speed[i];
    const cad = normalizedCad[i];
    if (typeof spd === "number" && spd > 1.0 && cad != null && cad >= 110) {
      const stride = spd / (cad / 60);
      if (stride >= 0.45 && stride <= 2.6) {
        out.push(roundTo(stride, 3));
        found = true;
        continue;
      }
    }
    out.push(null);
  }
  return { values: out, source: found ? "computed" : "none" };
}

/** Computes comprehensive biomechanics, running/cycling economy, and 1st-vs-2nd-half durability. */
export function computeBiomechanicsAndDurability(params: {
  sport: SportType;
  durationSec: number;
  distanceM?: number | null;
  avgHr?: number | null;
  avgPaceSecKm?: number | null;
  ngpSecKm?: number | null;
  avgPowerW?: number | null;
  normalizedPowerW?: number | null;
  avgCadence?: number | null;
  weightKg?: number | null;
  decouplingPct?: number | null;
  efficiencyFactor?: number | null;
  streams?: WorkoutStreamsData | null;
  sessionDynamics?: SessionDynamicsSummary | null;
}): {
  biomechanics: WorkoutBiomechanicsData;
  economy: WorkoutEconomyData;
  durability: WorkoutDurabilityData;
} {
  const {
    sport,
    durationSec,
    distanceM,
    avgHr,
    avgPaceSecKm,
    ngpSecKm,
    avgPowerW,
    normalizedPowerW,
    avgCadence,
    weightKg,
    decouplingPct,
    efficiencyFactor,
    streams,
    sessionDynamics,
  } = params;

  const isRun = sport === "run";
  const isBike = sport === "bike";

  // 1. Cadence & Stride Length
  const cadSamples = isRun && streams?.cadence
    ? normalizeRunCadenceStreamSpm(streams.cadence)
    : undefined;
  const rawRunCadAvg = isRun
    ? (avgValid(cadSamples, 100, 240) ?? normalizeRunCadenceSpm(avgCadence))
    : null;
  const avgCadenceSpm = rawRunCadAvg != null ? roundTo(rawRunCadAvg, 1) : null;

  const strideDerived = deriveStrideStreamM(streams, sport);
  let avgStrideLengthM: number | null = null;
  let strideLengthSource: WorkoutBiomechanicsData["strideLengthSource"] = "none";

  if (isRun) {
    const streamStrideAvg = avgValid(strideDerived.values, 0.45, 2.6);
    if (sessionDynamics?.avgStepLengthM && sessionDynamics.avgStepLengthM > 0.4) {
      avgStrideLengthM = roundTo(sessionDynamics.avgStepLengthM, 2);
      strideLengthSource = "fit";
    } else if (streamStrideAvg != null) {
      avgStrideLengthM = roundTo(streamStrideAvg, 2);
      strideLengthSource = strideDerived.source;
    } else if (avgCadenceSpm && distanceM && durationSec > 60) {
      const avgSpd = distanceM / durationSec;
      const computed = avgSpd / (avgCadenceSpm / 60);
      if (computed >= 0.45 && computed <= 2.6) {
        avgStrideLengthM = roundTo(computed, 2);
        strideLengthSource = "computed";
      }
    }
  }

  // 2. Vertical Oscillation, Vertical Ratio, GCT, Balance, Temp
  const streamOsc = avgValid(streams?.verticalOscCm, 2, 22);
  const avgVerticalOscCm =
    sessionDynamics?.avgVerticalOscCm != null
      ? roundTo(sessionDynamics.avgVerticalOscCm, 1)
      : streamOsc != null
        ? roundTo(streamOsc, 1)
        : null;

  const streamVr = avgValid(streams?.verticalRatioPct, 2, 20);
  let avgVerticalRatioPct: number | null =
    sessionDynamics?.avgVerticalRatioPct != null
      ? roundTo(sessionDynamics.avgVerticalRatioPct, 1)
      : streamVr != null
        ? roundTo(streamVr, 1)
        : null;
  if (avgVerticalRatioPct == null && avgVerticalOscCm != null && avgStrideLengthM != null && avgStrideLengthM > 0) {
    avgVerticalRatioPct = roundTo((avgVerticalOscCm / (avgStrideLengthM * 100)) * 100, 1);
  }

  const streamGct = avgValid(streams?.gctMs, 110, 450);
  const avgGctMs =
    sessionDynamics?.avgGctMs != null
      ? Math.round(sessionDynamics.avgGctMs)
      : streamGct != null
        ? Math.round(streamGct)
        : null;

  const streamGctBal = avgValid(streams?.gctBalancePct, 40, 60);
  const avgGctBalancePct =
    sessionDynamics?.avgGctBalancePct != null
      ? roundTo(sessionDynamics.avgGctBalancePct, 1)
      : streamGctBal != null
        ? roundTo(streamGctBal, 1)
        : null;

  const avgRunningPowerW = isRun && avgPowerW && avgPowerW > 50 ? Math.round(avgPowerW) : null;

  const bikeCadStream = isBike ? avgValid(streams?.cadence, 30, 150) : null;
  const avgBikeCadenceRpm = isBike
    ? (bikeCadStream != null ? Math.round(bikeCadStream) : avgCadence ? Math.round(avgCadence) : null)
    : null;

  const streamLr = avgValid(streams?.lrBalancePct, 35, 65);
  const avgLrBalancePct =
    sessionDynamics?.avgLrBalancePct != null
      ? roundTo(sessionDynamics.avgLrBalancePct, 1)
      : streamLr != null
        ? roundTo(streamLr, 1)
        : null;

  const variabilityIndex =
    isBike && normalizedPowerW && avgPowerW && avgPowerW > 20
      ? roundTo(normalizedPowerW / avgPowerW, 2)
      : null;

  const streamTemp = avgValid(streams?.tempC, -20, 55);
  const avgTempC =
    sessionDynamics?.avgTempC != null
      ? roundTo(sessionDynamics.avgTempC, 1)
      : streamTemp != null
        ? roundTo(streamTemp, 1)
        : null;

  const biomechanics: WorkoutBiomechanicsData = {
    avgCadenceSpm,
    avgStrideLengthM,
    strideLengthSource,
    avgVerticalOscCm,
    avgVerticalRatioPct,
    avgGctMs,
    avgGctBalancePct,
    avgRunningPowerW,
    avgBikeCadenceRpm,
    avgLrBalancePct,
    variabilityIndex,
    avgTempC,
  };

  // 3. Running Economy & Cycling Efficiency
  const refRunPace = ngpSecKm ?? avgPaceSecKm ?? null;
  const beatsPerKm =
    isRun && avgHr && avgHr > 60 && refRunPace && refRunPace > 150
      ? Math.round(avgHr * (refRunPace / 60))
      : null;

  const runSpeedMs = refRunPace && refRunPace > 120 ? 1000 / refRunPace : null;
  const fallbackRunEf =
    isRun && runSpeedMs && avgHr && avgHr > 60
      ? roundTo((runSpeedMs * 60) / avgHr, 3)
      : null;
  const runEf = isRun ? (efficiencyFactor ?? fallbackRunEf) : null;

  // Running Cost in J/kg/m (W/kg / m/s) when running power exists
  const runningCostWPerKgMs =
    isRun && avgRunningPowerW && weightKg && weightKg > 35 && runSpeedMs && runSpeedMs > 1.5
      ? roundTo(avgRunningPowerW / weightKg / runSpeedMs, 2)
      : null;

  // Normalized 0..100 Running Economy Index (transparent proxy from EF + optional vertical ratio)
  let runningEconomyIndex: number | null = null;
  if (isRun && runEf != null) {
    // EF (m/min)/bpm typically spans 0.85 (beginner) to 1.95 (elite)
    let score = ((runEf - 0.8) / 1.1) * 85 + 10;
    if (avgVerticalRatioPct != null) {
      // Bonus/penalty around 8.0% vertical ratio (lower is more economical)
      score += clamp((8.0 - avgVerticalRatioPct) * 2.5, -8, 8);
    }
    runningEconomyIndex = Math.round(clamp(score, 15, 99));
  }

  const refBikeW = isBike ? (normalizedPowerW ?? avgPowerW ?? null) : null;
  const cyclingEfWPerBpm =
    isBike && refBikeW && avgHr && avgHr > 60
      ? roundTo(refBikeW / avgHr, 2)
      : null;
  const bikeWPerKg =
    isBike && refBikeW && weightKg && weightKg > 35
      ? roundTo(refBikeW / weightKg, 2)
      : null;

  const economy: WorkoutEconomyData = {
    beatsPerKm,
    runningEconomyIndex,
    runningCostWPerKgMs,
    cyclingEfWPerBpm,
    bikeWPerKg,
  };

  // 4. Durability (1st half vs 2nd half drift on streams, trimming first 5 min warmup if >= 30 min)
  const isLongSession =
    (isRun && durationSec >= 3300) || (isBike && durationSec >= 5400);

  const emptyDurability: WorkoutDurabilityData = {
    score: null,
    isLongSession,
    firstHalfAvgHr: null,
    secondHalfAvgHr: null,
    hrDriftPct: null,
    firstHalfPaceSecKm: null,
    secondHalfPaceSecKm: null,
    paceDriftPct: null,
    firstHalfPowerW: null,
    secondHalfPowerW: null,
    powerDriftPct: null,
    firstHalfCadence: null,
    secondHalfCadence: null,
    cadenceDriftPct: null,
    firstHalfStrideM: null,
    secondHalfStrideM: null,
    strideDriftPct: null,
    firstHalfGctMs: null,
    secondHalfGctMs: null,
    gctDriftPct: null,
  };

  if (!streams || streams.t.length < 60 || durationSec < 1200) {
    return { biomechanics, economy, durability: emptyDurability };
  }

  const trimSec = durationSec >= 1800 ? 300 : 0;
  let startIdx = 0;
  if (trimSec > 0) {
    const foundIdx = streams.t.findIndex((sec) => sec >= trimSec);
    if (foundIdx > 0 && foundIdx < streams.t.length - 40) startIdx = foundIdx;
  }
  const midIdx = startIdx + Math.floor((streams.t.length - startIdx) / 2);

  const sliceAvg = (arr: Array<number | null> | undefined, from: number, to: number, min: number, max: number) =>
    arr ? avgValid(arr.slice(from, to), min, max) : null;

  const hr1 = sliceAvg(streams.hr, startIdx, midIdx, 75, 225);
  const hr2 = sliceAvg(streams.hr, midIdx, streams.t.length, 75, 225);

  const spd1 = sliceAvg(streams.speed, startIdx, midIdx, 1.0, 22);
  const spd2 = sliceAvg(streams.speed, midIdx, streams.t.length, 1.0, 22);
  const pace1 = isRun && spd1 ? roundTo(1000 / spd1, 1) : null;
  const pace2 = isRun && spd2 ? roundTo(1000 / spd2, 1) : null;

  const pow1 = sliceAvg(streams.power, startIdx, midIdx, 20, 1500);
  const pow2 = sliceAvg(streams.power, midIdx, streams.t.length, 20, 1500);

  const cadArr = isRun ? cadSamples : streams.cadence;
  const cadMin = isRun ? 110 : 35;
  const cadMax = isRun ? 235 : 145;
  const cad1 = sliceAvg(cadArr, startIdx, midIdx, cadMin, cadMax);
  const cad2 = sliceAvg(cadArr, midIdx, streams.t.length, cadMin, cadMax);

  const str1 = isRun ? sliceAvg(strideDerived.values, startIdx, midIdx, 0.45, 2.6) : null;
  const str2 = isRun ? sliceAvg(strideDerived.values, midIdx, streams.t.length, 0.45, 2.6) : null;

  const gct1 = isRun ? sliceAvg(streams.gctMs, startIdx, midIdx, 110, 450) : null;
  const gct2 = isRun ? sliceAvg(streams.gctMs, midIdx, streams.t.length, 110, 450) : null;

  const hrDriftPct = pctChange(hr1, hr2);
  const paceDriftPct = pctChange(pace1, pace2); // positive = slower 2nd half
  const powerDriftPct = pctChange(pow1, pow2);
  const cadenceDriftPct = pctChange(cad1, cad2);
  const strideDriftPct = pctChange(str1, str2); // negative = stride shortened
  const gctDriftPct = pctChange(gct1, gct2); // positive = longer ground contact

  // Composite Durability Score (0..100)
  let durabilityScore: number | null = null;
  const absDecoupling = decouplingPct != null ? Math.max(0, decouplingPct) : null;
  if (absDecoupling != null) {
    // 0% decoupling -> 96, 5% -> 81, 10% -> 62, 15% -> 42
    let s = 96 - absDecoupling * 3.4;
    if (isRun && strideDriftPct != null && strideDriftPct < -1.5) {
      s -= Math.abs(strideDriftPct + 1.5) * 1.8;
    }
    if (isRun && gctDriftPct != null && gctDriftPct > 2.0) {
      s -= (gctDriftPct - 2.0) * 1.5;
    }
    if (isLongSession && absDecoupling <= 5) {
      s += 3; // slight reward for sustaining long duration with low drift
    }
    durabilityScore = Math.round(clamp(s, 20, 99));
  }

  return {
    biomechanics,
    economy,
    durability: {
      score: durabilityScore,
      isLongSession,
      firstHalfAvgHr: hr1 != null ? roundTo(hr1, 1) : null,
      secondHalfAvgHr: hr2 != null ? roundTo(hr2, 1) : null,
      hrDriftPct,
      firstHalfPaceSecKm: pace1,
      secondHalfPaceSecKm: pace2,
      paceDriftPct,
      firstHalfPowerW: pow1 != null ? Math.round(pow1) : null,
      secondHalfPowerW: pow2 != null ? Math.round(pow2) : null,
      powerDriftPct,
      firstHalfCadence: cad1 != null ? roundTo(cad1, 1) : null,
      secondHalfCadence: cad2 != null ? roundTo(cad2, 1) : null,
      cadenceDriftPct,
      firstHalfStrideM: str1 != null ? roundTo(str1, 2) : null,
      secondHalfStrideM: str2 != null ? roundTo(str2, 2) : null,
      strideDriftPct,
      firstHalfGctMs: gct1 != null ? Math.round(gct1) : null,
      secondHalfGctMs: gct2 != null ? Math.round(gct2) : null,
      gctDriftPct,
    },
  };
}

/** Builds automatic 1 km (run) or 5 km (bike) splits from stored streams. */
export function computeAutoSplits(
  streams: WorkoutStreamsData | null | undefined,
  sport: SportType
): WorkoutLapData[] {
  if (!streams || !streams.speed || streams.t.length < 10) return [];
  const splitTargetM = sport === "bike" ? 5000 : 1000;
  const strideDerived = deriveStrideStreamM(streams, sport);
  const normalizedRunCadence =
    sport === "run" && streams.cadence ? normalizeRunCadenceStreamSpm(streams.cadence) : null;

  const splits: WorkoutLapData[] = [];
  let accDist = 0;
  let segDist = 0;
  let segStartSec = streams.t[0] ?? 0;
  let segStartIdx = 0;

  const flushSegment = (endIdx: number, endSec: number) => {
    if (segDist < splitTargetM * 0.25) return;
    const dur = Math.max(1, endSec - segStartSec);
    const hrs = streams.hr?.slice(segStartIdx, endIdx + 1) ?? [];
    const pows = streams.power?.slice(segStartIdx, endIdx + 1) ?? [];
    const cads =
      sport === "run"
        ? (normalizedRunCadence?.slice(segStartIdx, endIdx + 1) ?? [])
        : (streams.cadence?.slice(segStartIdx, endIdx + 1) ?? []);
    const strides = strideDerived.values.slice(segStartIdx, endIdx + 1);
    const oscs = streams.verticalOscCm?.slice(segStartIdx, endIdx + 1) ?? [];
    const vrs = streams.verticalRatioPct?.slice(segStartIdx, endIdx + 1) ?? [];
    const gcts = streams.gctMs?.slice(segStartIdx, endIdx + 1) ?? [];
    const elevs = streams.elev?.slice(segStartIdx, endIdx + 1) ?? [];

    let elevGain = 0;
    for (let k = 1; k < elevs.length; k++) {
      const prev = elevs[k - 1];
      const cur = elevs[k];
      if (typeof prev === "number" && typeof cur === "number" && cur > prev) {
        elevGain += cur - prev;
      }
    }

    const validHr = hrs.filter((v): v is number => typeof v === "number" && v > 50);
    const avgHr = validHr.length > 0 ? roundTo(validHr.reduce((a, b) => a + b, 0) / validHr.length, 0) : null;
    const maxHr = validHr.length > 0 ? Math.max(...validHr) : null;
    const avgPowerW = avgValid(pows, 10, 1500);
    const avgCad = avgValid(cads, 30, 240);
    const avgStride = avgValid(strides, 0.45, 2.6);
    const avgOsc = avgValid(oscs, 2, 22);
    const avgVr = avgValid(vrs, 2, 20);
    const avgGct = avgValid(gcts, 110, 450);

    splits.push({
      index: splits.length + 1,
      startSec: segStartSec,
      durationSec: Math.round(dur),
      distanceM: Math.round(segDist),
      avgHr,
      maxHr,
      avgPaceSecKm: segDist > 50 ? roundTo((dur / segDist) * 1000, 1) : null,
      avgPowerW: avgPowerW != null ? Math.round(avgPowerW) : null,
      avgCadence: avgCad != null ? roundTo(avgCad, 1) : null,
      avgStrideLengthM: avgStride != null ? roundTo(avgStride, 2) : null,
      avgVerticalOscCm: avgOsc != null ? roundTo(avgOsc, 1) : null,
      avgVerticalRatioPct: avgVr != null ? roundTo(avgVr, 1) : null,
      avgGctMs: avgGct != null ? Math.round(avgGct) : null,
      elevationGainM: elevGain > 0 ? Math.round(elevGain) : null,
    });
  };

  for (let i = 1; i < streams.t.length; i++) {
    const dt = clamp(streams.t[i] - streams.t[i - 1], 0, 15);
    const spd = streams.speed[i] ?? streams.speed[i - 1] ?? 0;
    const d = spd > 0 ? spd * dt : 0;
    accDist += d;
    segDist += d;

    if (segDist >= splitTargetM) {
      flushSegment(i, streams.t[i]);
      segDist = 0;
      segStartSec = streams.t[i];
      segStartIdx = i;
    }
  }

  if (segDist >= splitTargetM * 0.25 && accDist > 0) {
    flushSegment(streams.t.length - 1, streams.t[streams.t.length - 1]);
  }

  return splits;
}
