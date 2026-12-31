import { describe, expect, it } from "vitest";
import type { WorkoutRow } from "@/db/schema";
import type { WorkoutAnalyticsData, WorkoutStreamsData } from "@/lib/schemas/workout";
import {
  buildOverlaySeries,
  computeCompareKpis,
  rankComparableWorkouts,
} from "@/lib/physiology/workout-compare";

function makeRun(id: string, date: string, title: string, distM: number, durSec: number, pace: number, hr: number): WorkoutRow {
  return {
    id,
    date,
    startedAt: null,
    sport: "run",
    status: "completed",
    title,
    notes: null,
    plannedDurationSec: durSec,
    plannedDistanceM: distM,
    plannedElevationM: null,
    plannedTss: 60,
    structureJson: null,
    durationSec: durSec,
    movingDurationSec: durSec,
    distanceM: distM,
    elevationGainM: 80,
    avgHr: hr,
    maxHr: hr + 15,
    avgPowerW: null,
    normalizedPowerW: null,
    workKj: null,
    avgPaceSecKm: pace,
    ngpSecKm: pace - 3,
    avgCadence: 176,
    tss: 65,
    intensityFactor: 0.82,
    trimp: 85,
    rpe: 6,
    srpe: 360,
    caloriesKcal: 700,
    strengthSetsJson: null,
    analyticsVersion: 4,
    analyticsJson: null,
    source: "fit",
    externalId: null,
    fileHash: null,
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T08:00:00Z",
  };
}

const MOCK_ANALYTICS: WorkoutAnalyticsData = {
  version: 4,
  zoneSec: { z1: 2400, z2: 600, z3: 0 },
  zoneSource: "hr",
  decouplingPct: 2.4,
  efficiencyFactor: 1.52,
  mechanicalTonnageKg: 0,
  heavyStrengthSets: 0,
  neuromuscularMin: 0,
};

describe("Workout comparison engine (V2.2)", () => {
  it("ranks same-sport sessions with closest distance & matching title first", () => {
    const base = makeRun("a", "2026-12-20", "Tempo 10km Parc", 10000, 2700, 270, 162);
    const close = makeRun("b", "2026-12-10", "Tempo 10km Parc", 10100, 2750, 272, 165);
    const far = makeRun("c", "2026-12-18", "Sortie longue", 26000, 8100, 310, 146);
    const bike = { ...makeRun("d", "2026-12-19", "Tempo 10km", 10000, 1500, 150, 150), sport: "bike" as const };

    const ranked = rankComparableWorkouts(base, [base, far, bike, close]);
    expect(ranked.map((r) => r.id)).toEqual(["b", "c"]);
  });

  it("builds aligned distance and time overlay curves and computes KPI deltas", () => {
    const sA: WorkoutStreamsData = {
      t: [0, 60, 120, 180],
      speed: [3.5, 3.6, 3.6, 3.7],
      pace: [285, 278, 278, 270],
      hr: [140, 150, 155, 160],
    };
    const sB: WorkoutStreamsData = {
      t: [0, 60, 120, 180],
      speed: [3.2, 3.3, 3.4, 3.4],
      pace: [312, 303, 294, 294],
      hr: [145, 154, 158, 164],
    };

    const byTime = buildOverlaySeries({ streamsA: sA, streamsB: sB, axis: "time", metric: "hr", pointsCount: 10 });
    expect(byTime).toHaveLength(10);
    expect(byTime[0].x).toBe(0);
    expect(byTime[9].x).toBe(3);
    expect(byTime[5].a).not.toBeNull();

    const byDist = buildOverlaySeries({ streamsA: sA, streamsB: sB, axis: "distance", metric: "pace", pointsCount: 10 });
    expect(byDist).toHaveLength(10);
    expect(byDist[9].x).toBeGreaterThan(0.5);

    const kpis = computeCompareKpis({
      workoutA: makeRun("a", "2026-12-20", "A", 10000, 2700, 270, 158),
      analyticsA: { ...MOCK_ANALYTICS, efficiencyFactor: 1.58, decouplingPct: 1.8 },
      workoutB: makeRun("b", "2026-12-10", "B", 10000, 2800, 280, 164),
      analyticsB: { ...MOCK_ANALYTICS, efficiencyFactor: 1.48, decouplingPct: 3.5 },
    });
    const paceRow = kpis.find((k) => k.key === "pace");
    expect(paceRow?.deltaText).toBe("-10 s/km");
    expect(paceRow?.tone).toBe("good");
  });
});
