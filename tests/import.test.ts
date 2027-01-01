import { describe, expect, it } from "vitest";
import { gzipSync, zipSync } from "fflate";
import { parseGpxXml, parseTcxXml } from "@/lib/import/xml-parser";
import { unpackActivityBuffer } from "@/lib/import/fit-parser";
import { findDuplicateWorkout, findPlannedMatch } from "@/lib/import/dedup";
import type { WorkoutRow } from "@/db/schema";
import type { ParsedActivity } from "@/lib/import/types";

const SAMPLE_GPX = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1">
  <trk>
    <name>Footing Parc</name>
    <type>running</type>
    <trkseg>
      <trkpt lat="48.8566" lon="2.3522"><ele>35</ele><time>2026-05-01T07:00:00Z</time><extensions><TrackPointExtension><hr>140</hr></TrackPointExtension></extensions></trkpt>
      <trkpt lat="48.8576" lon="2.3522"><ele>37</ele><time>2026-05-01T07:00:30Z</time><extensions><TrackPointExtension><hr>146</hr></TrackPointExtension></extensions></trkpt>
      <trkpt lat="48.8586" lon="2.3522"><ele>40</ele><time>2026-05-01T07:01:00Z</time><extensions><TrackPointExtension><hr>150</hr></TrackPointExtension></extensions></trkpt>
    </trkseg>
  </trk>
</gpx>`;

const SAMPLE_TCX = `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase>
  <Activities>
    <Activity Sport="Biking">
      <Id>2026-05-02T08:00:00Z</Id>
      <Lap StartTime="2026-05-02T08:00:00Z">
        <TotalTimeSeconds>1800</TotalTimeSeconds>
        <DistanceMeters>15000</DistanceMeters>
        <Calories>420</Calories>
        <Track>
          <Trackpoint><Time>2026-05-02T08:00:00Z</Time><DistanceMeters>0</DistanceMeters><HeartRateBpm><Value>135</Value></HeartRateBpm><Extensions><TPX><Watts>210</Watts></TPX></Extensions></Trackpoint>
          <Trackpoint><Time>2026-05-02T08:00:10Z</Time><DistanceMeters>85</DistanceMeters><HeartRateBpm><Value>145</Value></HeartRateBpm><Extensions><TPX><Watts>230</Watts></TPX></Extensions></Trackpoint>
        </Track>
      </Lap>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;

function makeWorkout(overrides: Partial<WorkoutRow>): WorkoutRow {
  return {
    id: "w1",
    date: "2026-05-01",
    startedAt: "2026-05-01T07:00:00.000Z",
    sport: "run",
    status: "completed",
    title: "EF",
    notes: null,
    plannedDurationSec: null,
    plannedDistanceM: null,
    plannedElevationM: null,
    plannedTss: null,
    structureJson: null,
    durationSec: 3000,
    movingDurationSec: 3000,
    distanceM: 10000,
    elevationGainM: 50,
    avgHr: 145,
    maxHr: 160,
    avgPowerW: null,
    normalizedPowerW: null,
    workKj: null,
    avgPaceSecKm: 300,
    ngpSecKm: null,
    avgCadence: null,
    tss: 55,
    intensityFactor: 0.8,
    trimp: 75,
    rpe: null,
    srpe: null,
    caloriesKcal: 650,
    strengthSetsJson: null,
    analyticsVersion: 2,
    analyticsJson: null,
    source: "strava",
    externalId: "strava:123",
    fileHash: "abc123",
    createdAt: "2026-05-01T08:00:00Z",
    updatedAt: "2026-05-01T08:00:00Z",
    ...overrides,
  };
}

describe("Import Parsers & Deduplication", () => {
  it("parses GPX track with HR, elevation gain and Haversine distance", () => {
    const res = parseGpxXml(SAMPLE_GPX);
    expect(res.sport).toBe("run");
    expect(res.title).toBe("Footing Parc");
    expect(res.durationSec).toBe(60);
    expect(res.distanceM).toBeGreaterThan(200);
    expect(res.elevationGainM).toBeGreaterThanOrEqual(4);
    expect(res.avgHr).toBeCloseTo(145.3, 0);
  });

  it("extracts and normalizes running cadence from GPX extensions", () => {
    const gpxWithCad = SAMPLE_GPX.replaceAll(
      "</hr></TrackPointExtension>",
      "</hr><cad>85</cad></TrackPointExtension>"
    );
    const res = parseGpxXml(gpxWithCad);
    expect(res.avgCadence).toBe(170);
    expect(res.streams?.cadence).toEqual([170, 170, 170]);
  });

  it("parses TCX activity with power and HR", () => {
    const res = parseTcxXml(SAMPLE_TCX);
    expect(res.sport).toBe("bike");
    expect(res.durationSec).toBe(1800);
    expect(res.distanceM).toBe(15000);
    expect(res.avgPowerW).toBe(220);
  });

  it("unpacks .gpx.gz and .zip archives transparently", () => {
    const raw = new TextEncoder().encode(SAMPLE_GPX);
    const gz = gzipSync(raw);
    const fromGz = unpackActivityBuffer(gz, "morning.gpx.gz");
    expect(fromGz.kind).toBe("gpx");

    const zipped = zipSync({ "nested/ride.tcx": new TextEncoder().encode(SAMPLE_TCX) });
    const fromZip = unpackActivityBuffer(zipped, "export.zip");
    expect(fromZip.kind).toBe("tcx");
  });

  it("detects duplicates by hash, temporal proximity, and matches single planned workout", () => {
    const incoming: ParsedActivity = {
      sport: "run",
      date: "2026-05-01",
      startedAt: "2026-05-01T07:02:00.000Z",
      title: "Coros Run",
      durationSec: 3010,
      movingDurationSec: 3010,
      distanceM: 10050,
      elevationGainM: 50,
      avgHr: 145,
      maxHr: 160,
      avgPowerW: null,
      workKj: null,
      avgCadence: null,
      caloriesKcal: null,
      streams: null,
    };

    const existingCompleted = makeWorkout({ id: "w-done", status: "completed" });
    expect(findDuplicateWorkout(incoming, [existingCompleted])?.id).toBe("w-done");

    const singlePlanned = makeWorkout({ id: "w-plan", status: "planned", startedAt: null, fileHash: null, externalId: null });
    expect(findPlannedMatch(incoming, [singlePlanned])?.id).toBe("w-plan");

    // Two planned runs on the same day => ambiguous => do not auto-merge
    const secondPlanned = makeWorkout({ id: "w-plan-2", status: "planned", startedAt: null, fileHash: null, externalId: null });
    expect(findPlannedMatch(incoming, [singlePlanned, secondPlanned])).toBeNull();
  });
});
