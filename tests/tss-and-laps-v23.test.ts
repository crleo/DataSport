import { describe, expect, it } from "vitest";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import type { ThresholdSnapshot } from "@/lib/physiology/zones";
import {
  computeGapStream,
  computeNgpSecKm,
  computeStreamHrTss,
  computeSwimTss,
  resolveWorkoutTss,
} from "@/lib/physiology/metrics";
import {
  computeDistanceSplits,
  computeDurationSplits,
  detectAutoIntervals,
} from "@/lib/physiology/laps";
import { buildHighResChartSeries } from "@/lib/physiology/chart-series";

const THRESHOLDS: ThresholdSnapshot = {
  runLt1Hr: 148,
  runLt2Hr: 172,
  runLt1PaceSec: 300,
  runLt2PaceSec: 240,
  bikeLt1Hr: 140,
  bikeLt2Hr: 165,
  bikeLt1Watts: 200,
  bikeLt2Watts: 260,
  swimCssSec100m: 100,
  restingHr: 48,
  maxHr: 190,
};

describe("Refined TSS engine (V2.3)", () => {
  it("computes cubic Swim TSS (100 sTSS for 1h at CSS)", () => {
    const exact = computeSwimTss(3600, 100, 100);
    expect(exact.intensityFactor).toBe(1);
    expect(exact.tss).toBe(100);

    const easy = computeSwimTss(3600, 115, 100);
    expect(easy.tss).toBeLessThan(70);
  });

  it("integrates hrTSS second-by-second higher than flat avg for interval HR", () => {
    const t = Array.from({ length: 1200 }, (_, i) => i);
    // 10 min easy (130) + 10 min hard (180), avg = 155
    const hr = [...Array(600).fill(130), ...Array(600).fill(180)];
    const streamRes = computeStreamHrTss({
      streams: { t, hr },
      activeDurationSec: 1200,
      avgHr: 155,
      lt2Hr: 172,
    })!;
    const flatRes = computeStreamHrTss({
      streams: null,
      activeDurationSec: 1200,
      avgHr: 155,
      lt2Hr: 172,
    })!;
    expect(streamRes.tss).toBeGreaterThan(flatRes.tss);
  });

  it("excludes pauses via movingDurationSec and switches TSS sources cleanly", () => {
    const resAuto = resolveWorkoutTss({
      sport: "run",
      durationSec: 4500, // 1h15 total with 15 min stops
      movingDurationSec: 3600, // 1h moving
      avgPaceSecKm: 240,
      ngpSecKm: 240,
      avgHr: 155,
      thresholds: THRESHOLDS,
    });
    expect(resAuto.source).toBe("pace");
    expect(resAuto.tss).toBe(100); // based on 3600s moving, not 4500s elapsed
    expect(resAuto.candidates.hr).toBeDefined();

    const resHrLocked = resolveWorkoutTss({
      sport: "run",
      durationSec: 4500,
      movingDurationSec: 3600,
      avgPaceSecKm: 240,
      ngpSecKm: 240,
      avgHr: 155,
      thresholds: THRESHOLDS,
      preferredSource: "hr",
    });
    expect(resHrLocked.source).toBe("hr");
    expect(resHrLocked.tss).toBeLessThan(100);
  });

  it("computes smooth GAP stream and 30s-windowed NGP", () => {
    const n = 120;
    const t = Array.from({ length: n }, (_, i) => i);
    const speed = Array(n).fill(3.5);
    const elev = Array.from({ length: n }, (_, i) => 100 + i * 0.25); // ~7% climb
    const { gapSecKm } = computeGapStream(speed, elev, t);
    expect(gapSecKm[80]).not.toBeNull();
    expect(gapSecKm[80]!).toBeLessThan(1000 / 3.5);

    const ngp = computeNgpSecKm(speed, elev, t)!;
    expect(ngp).toBeLessThan(285);
  });
});

describe("Dynamic splits, auto-interval detection & high-res chart series (V2.3)", () => {
  it("detects warmup + 3 hard intervals + recoveries + cooldown automatically", () => {
    const t: number[] = [];
    const speed: number[] = [];
    const pace: number[] = [];
    const hr: number[] = [];

    const pushBlock = (sec: number, spd: number, heart: number) => {
      for (let i = 0; i < sec; i++) {
        t.push(t.length);
        speed.push(spd);
        pace.push(Math.round(1000 / spd));
        hr.push(heart);
      }
    };

    pushBlock(300, 3.0, 138); // 5m warmup (5:33/km)
    for (let rep = 0; rep < 3; rep++) {
      pushBlock(180, 4.4, 174); // 3m effort (3:47/km)
      if (rep < 2) pushBlock(120, 2.8, 145); // 2m recovery
    }
    pushBlock(300, 3.0, 140); // 5m cooldown

    const streams: WorkoutStreamsData = { t, speed, pace, hr };
    const detected = detectAutoIntervals(streams, "run", THRESHOLDS);

    expect(detected.hasStructuredEfforts).toBe(true);
    expect(detected.workSummary?.count).toBe(3);
    expect(detected.intervals[0].kind).toBe("warmup");
    expect(detected.intervals[detected.intervals.length - 1].kind).toBe("cooldown");

    const splits500m = computeDistanceSplits(streams, "run", 500);
    expect(splits500m.length).toBeGreaterThanOrEqual(8);

    const splits5m = computeDurationSplits(streams, "run", 300);
    expect(splits5m.length).toBe(Math.round(t.length / 300));
  });

  it("caps full chart at 900 bin-averaged points and switches to 100% native 1s on zoom", () => {
    const n = 3600;
    const t = Array.from({ length: n }, (_, i) => i);
    const speed = Array(n).fill(3.8);
    const pace = Array(n).fill(263);
    const hr = Array(n).fill(152);
    const elev = Array.from({ length: n }, (_, i) => 100 + Math.sin(i / 200) * 15);
    const streams: WorkoutStreamsData = { t, speed, pace, hr, elev };

    const full = buildHighResChartSeries({ streams, sport: "run", smoothingSec: 5 });
    expect(full.points.length).toBe(900);
    expect(full.isNative1s).toBe(false);
    expect(full.selectionSummary).toBeNull();

    const zoomed = buildHighResChartSeries({
      streams,
      sport: "run",
      smoothingSec: 1,
      zoomRange: { startSec: 600, endSec: 900 },
    });
    expect(zoomed.isNative1s).toBe(true);
    expect(zoomed.points.length).toBe(301);
    expect(zoomed.selectionSummary?.durationSec).toBe(300);
    expect(zoomed.selectionSummary?.avgPaceSecKm).toBeCloseTo(263, 0);
  });
});
