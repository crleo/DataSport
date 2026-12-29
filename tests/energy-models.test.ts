import { describe, expect, it } from "vitest";
import {
  computeBikeInternalEnergy,
  computeRunBiomechanicalEnergy,
} from "@/lib/nutrition/energy-models";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";

describe("internal biomechanical & physics calorie models", () => {
  it("computes flat Margaria net cost and adds elevation gain surcharge in macro running mode", () => {
    const flat = computeRunBiomechanicalEnergy({
      distanceM: 10000,
      elevationGainM: 0,
      durationSec: 3000,
      weightKg: 70,
      bmrPerHour: 72,
      margariaNetKcalPerKgKm: 0.9,
    });
    expect(flat).not.toBeNull();
    // 0.90 * 70 * 10 = 630 kcal net
    expect(flat!.netKcal).toBeCloseTo(630, 1);
    expect(flat!.elevationBonusKcal).toBe(0);

    const trail = computeRunBiomechanicalEnergy({
      distanceM: 10000,
      elevationGainM: 500,
      durationSec: 3600,
      weightKg: 70,
      bmrPerHour: 72,
      margariaNetKcalPerKgKm: 0.9,
    });
    expect(trail).not.toBeNull();
    // 10 + 500 * 0.008 = 14 eq km -> 0.90 * 70 * 14 = 882 kcal net (+252 D+)
    expect(trail!.netKcal).toBeCloseTo(882, 1);
    expect(trail!.elevationBonusKcal).toBeCloseTo(252, 1);
    expect(trail!.method).toContain("D+");
  });

  it("integrates Minetti (2002) grade cost over running altitude streams", () => {
    // 100s uphill at 3 m/s (300 m horizontal, +30 m climb = +10% grade)
    const n = 101;
    const t = Array.from({ length: n }, (_, i) => i);
    const speed = Array.from({ length: n }, () => 3.0);
    const elevFlat = Array.from({ length: n }, () => 100);
    const elevClimb = Array.from({ length: n }, (_, i) => 100 + i * 0.3);

    const flatStreams: WorkoutStreamsData = { t, speed, elev: elevFlat };
    const climbStreams: WorkoutStreamsData = { t, speed, elev: elevClimb };

    const flatRes = computeRunBiomechanicalEnergy({
      distanceM: 300,
      durationSec: 100,
      weightKg: 70,
      bmrPerHour: 72,
      margariaNetKcalPerKgKm: 0.9,
      streams: flatStreams,
    });
    const climbRes = computeRunBiomechanicalEnergy({
      distanceM: 300,
      durationSec: 100,
      weightKg: 70,
      bmrPerHour: 72,
      margariaNetKcalPerKgKm: 0.9,
      streams: climbStreams,
    });

    expect(flatRes?.source).toBe("run_minetti_streams");
    expect(climbRes?.source).toBe("run_minetti_streams");
    // +10% grade in Minetti is ~1.65x flat running energy cost
    expect(climbRes!.netKcal).toBeGreaterThan(flatRes!.netKcal * 1.5);
  });

  it("prioritizes real power meter on bike, and uses Martin physics (gravity + aero + rolling) without power", () => {
    const withPower = computeBikeInternalEnergy({
      durationSec: 3600,
      distanceM: 30000,
      elevationGainM: 400,
      workKj: 720,
      avgPowerW: 200,
      weightKg: 70,
      bikeMassKg: 9,
      bikeCrr: 0.0045,
      bikeCdA: 0.34,
      cyclingEfficiency: 0.23,
      bmrPerHour: 72,
    });
    expect(withPower?.source).toBe("power_meter");
    expect(withPower!.grossKcal).toBeCloseTo(720 / (4.1855 * 0.23), 1);

    const flatNoPower = computeBikeInternalEnergy({
      durationSec: 3600,
      distanceM: 30000,
      elevationGainM: 0,
      weightKg: 70,
      bikeMassKg: 9,
      bikeCrr: 0.0045,
      bikeCdA: 0.34,
      cyclingEfficiency: 0.23,
      bmrPerHour: 72,
    });
    const hillyNoPower = computeBikeInternalEnergy({
      durationSec: 3600,
      distanceM: 30000,
      elevationGainM: 800,
      weightKg: 70,
      bikeMassKg: 9,
      bikeCrr: 0.0045,
      bikeCdA: 0.34,
      cyclingEfficiency: 0.23,
      bmrPerHour: 72,
    });
    expect(flatNoPower?.source).toBe("cycling_physics_macro");
    expect(hillyNoPower?.source).toBe("cycling_physics_macro");
    expect(hillyNoPower!.netKcal).toBeGreaterThan(flatNoPower!.netKcal + 400);
  });

  it("integrates Martin cycling physics over speed + elevation streams (zero watts on steep descents)", () => {
    const n = 121;
    const t = Array.from({ length: n }, (_, i) => i);
    const speed = Array.from({ length: n }, () => 6.0); // 21.6 km/h
    const elevUp = Array.from({ length: n }, (_, i) => 200 + i * 0.36); // +6% climb
    const elevDown = Array.from({ length: n }, (_, i) => 300 - i * 0.48); // -8% coasting descent

    const up = computeBikeInternalEnergy({
      durationSec: 120,
      weightKg: 70,
      bikeMassKg: 9,
      bikeCrr: 0.0045,
      bikeCdA: 0.34,
      cyclingEfficiency: 0.23,
      bmrPerHour: 72,
      streams: { t, speed, elev: elevUp },
    });
    const down = computeBikeInternalEnergy({
      durationSec: 120,
      weightKg: 70,
      bikeMassKg: 9,
      bikeCrr: 0.0045,
      bikeCdA: 0.34,
      cyclingEfficiency: 0.23,
      bmrPerHour: 72,
      streams: { t, speed, elev: elevDown },
    });

    expect(up?.source).toBe("cycling_physics_streams");
    expect(up!.estimatedWorkKj).toBeGreaterThan(25);
    expect(down).toBeNull(); // steep -8% descent requires 0 pedaling power
  });
});
