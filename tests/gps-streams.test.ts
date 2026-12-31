import { describe, expect, it } from "vitest";
import { parseGpxXml } from "@/lib/import/xml-parser";
import {
  buildColoredSegments,
  extractGpsRoutePoints,
  extractKmMarkers,
} from "@/lib/import/gps-utils";
import { buildGpxRacePlan } from "@/lib/race/gpx-race-planner";
import type { AthleteProfileRow } from "@/db/schema";

const SAMPLE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="DataSportTest">
  <trk>
    <name>Sortie Parc</name>
    <type>running</type>
    <trkseg>
      <trkpt lat="48.85660" lon="2.35220"><ele>35</ele><time>2026-12-20T08:00:00Z</time></trkpt>
      <trkpt lat="48.86110" lon="2.35220"><ele>45</ele><time>2026-12-20T08:02:30Z</time></trkpt>
      <trkpt lat="48.86560" lon="2.35220"><ele>70</ele><time>2026-12-20T08:05:00Z</time></trkpt>
      <trkpt lat="48.87010" lon="2.35220"><ele>55</ele><time>2026-12-20T08:07:30Z</time></trkpt>
      <trkpt lat="48.87460" lon="2.35220"><ele>40</ele><time>2026-12-20T08:10:00Z</time></trkpt>
    </trkseg>
  </trk>
</gpx>`;

const MOCK_PROFILE: AthleteProfileRow = {
  id: 1,
  birthDate: "1992-01-01",
  sex: "M",
  heightCm: 178,
  weightKg: 70,
  runLt1Hr: 148,
  runLt2Hr: 172,
  runLt1PaceSec: 300,
  runLt2PaceSec: 245,
  vdot: 52,
  bikeLt1Hr: 140,
  bikeLt2Hr: 165,
  bikeLt1Watts: 200,
  bikeLt2Watts: 270,
  swimCssSec100m: 105,
  restingHr: 48,
  maxHr: 190,
  postureFactor: 1.1,
  cyclingEfficiency: 0.23,
  tefMode: "fixed_point",
  targetProtGKg: 1.8,
  minFatGKg: 1.1,
  minFatDejPct: 0.2,
  kcalOffset: 0,
  autoDeductSportSteps: true,
  dejConstantsJson: null,
  goalName: null,
  goalDate: null,
  goalSport: null,
  aiProvider: "gemini",
  geminiApiKeyOverride: null,
  geminiModelOverride: null,
  openaiBaseUrl: null,
  openaiApiKeyOverride: null,
  openaiModel: null,
  updatedAt: "2026-12-01T00:00:00Z",
};

describe("GPS streams & route segmentation (V2.2)", () => {
  it("preserves lat/lon in GPX parser and builds colored route segments + km markers", () => {
    const parsed = parseGpxXml(SAMPLE_GPX);
    expect(parsed.streams?.lat?.length).toBe(5);
    expect(parsed.streams?.lon?.length).toBe(5);

    const routePts = extractGpsRoutePoints(parsed.streams);
    expect(routePts).toHaveLength(5);
    expect(routePts[routePts.length - 1].distKm).toBeGreaterThan(1.5);

    const segs = buildColoredSegments(routePts, "grade");
    expect(segs).toHaveLength(4);
    expect(segs.every((s) => s.color.startsWith("#"))).toBe(true);

    const kmMarkers = extractKmMarkers(routePts);
    expect(kmMarkers.length).toBeGreaterThanOrEqual(1);
    expect(kmMarkers[0].km).toBe(1);
  });

  it("retains lat/lon on GPX race planner profile points", () => {
    const plan = buildGpxRacePlan({
      gpxXml: SAMPLE_GPX,
      sport: "run",
      targetTier: "realistic",
      pacingStrategy: "even_effort",
      carbsGPerHour: 60,
      hydrationMlPerHour: 600,
      profile: MOCK_PROFILE,
    });
    expect(plan.profilePoints.length).toBeGreaterThanOrEqual(2);
    expect(plan.profilePoints[0].lat).toBeCloseTo(48.8566, 3);
    expect(plan.profilePoints[0].lon).toBeCloseTo(2.3522, 3);
  });
});
