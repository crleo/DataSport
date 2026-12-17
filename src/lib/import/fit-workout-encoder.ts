import { Encoder, Profile, type Mesg } from "@garmin/fitsdk";
import type { WorkoutRow } from "@/db/schema";
import type { WorkoutStep } from "@/lib/schemas/workout";
import type { ThresholdSnapshot } from "@/lib/physiology/zones";

function mapSportToFit(sport: WorkoutRow["sport"]): string {
  switch (sport) {
    case "run":
      return "running";
    case "bike":
      return "cycling";
    case "swim":
      return "swimming";
    case "strength":
      return "training";
    default:
      return "generic";
  }
}

function mapIntensityToFit(type: "warmup" | "active" | "recovery" | "cooldown"): string {
  if (type === "warmup") return "warmup";
  if (type === "recovery") return "recovery";
  if (type === "cooldown") return "cooldown";
  return "active";
}

/**
 * Encodes a structured DataSport workout (WorkoutStep[]) into a binary Garmin/Coros .fit
 * workout file using @garmin/fitsdk Encoder.
 */
export function encodeWorkoutToFit(params: {
  workout: WorkoutRow;
  steps: WorkoutStep[];
  thresholds: ThresholdSnapshot;
}): Uint8Array {
  const { workout, steps, thresholds } = params;
  const encoder = new Encoder();
  const fitSport = mapSportToFit(workout.sport);

  encoder.onMesg(Profile.MesgNum.FILE_ID, {
    type: "workout",
    manufacturer: "development",
    product: 1,
    serialNumber: 20260001,
    timeCreated: new Date(),
  } as unknown as Mesg);

  // Expand into flat FIT step list (supporting 1-level repeat_steps)
  const fitSteps: Array<Record<string, unknown>> = [];
  for (const step of steps) {
    if (step.type === "repeat") {
      const startIndex = fitSteps.length;
      for (const sub of step.steps) {
        fitSteps.push(buildLeafFitStep(fitSteps.length, sub, workout.sport, thresholds));
      }
      fitSteps.push({
        messageIndex: fitSteps.length,
        durationType: "repeatUntilStepsCmplt",
        durationValue: startIndex,
        targetType: "open",
        targetValue: step.repeats,
      });
    } else {
      fitSteps.push(buildLeafFitStep(fitSteps.length, step, workout.sport, thresholds));
    }
  }

  encoder.onMesg(Profile.MesgNum.WORKOUT, {
    sport: fitSport,
    wktName: workout.title.slice(0, 48),
    numValidSteps: fitSteps.length,
  } as unknown as Mesg);

  for (const fs of fitSteps) {
    encoder.onMesg(Profile.MesgNum.WORKOUT_STEP, fs as unknown as Mesg);
  }

  return encoder.close();
}

function buildLeafFitStep(
  index: number,
  step: {
    type: "warmup" | "active" | "recovery" | "cooldown";
    label?: string;
    durationSec?: number;
    distanceM?: number;
    targetZone: "Z1" | "Z2" | "Z3";
    targetPowerW?: number;
  },
  sport: WorkoutRow["sport"],
  thresholds: ThresholdSnapshot
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    messageIndex: index,
    wktStepName: (step.label ?? `${step.type} ${step.targetZone}`).slice(0, 24),
    intensity: mapIntensityToFit(step.type),
  };

  if (step.durationSec && step.durationSec > 0) {
    base.durationType = "time";
    base.durationValue = Math.round(step.durationSec * 1000); // ms in FIT
  } else if (step.distanceM && step.distanceM > 0) {
    base.durationType = "distance";
    base.durationValue = Math.round(step.distanceM * 100); // cm in FIT
  } else {
    base.durationType = "open";
    base.durationValue = 0;
  }

  if (sport === "bike") {
    const lowW =
      step.targetPowerW != null
        ? Math.round(step.targetPowerW * 0.95)
        : step.targetZone === "Z1"
          ? Math.round(thresholds.bikeLt1Watts * 0.7)
          : step.targetZone === "Z2"
            ? thresholds.bikeLt1Watts
            : thresholds.bikeLt2Watts;
    const highW =
      step.targetPowerW != null
        ? Math.round(step.targetPowerW * 1.05)
        : step.targetZone === "Z1"
          ? thresholds.bikeLt1Watts
          : step.targetZone === "Z2"
            ? thresholds.bikeLt2Watts
            : Math.round(thresholds.bikeLt2Watts * 1.2);
    base.targetType = "power";
    base.targetValue = 0;
    base.customTargetValueLow = lowW + 1000; // FIT power offset (+1000 W)
    base.customTargetValueHigh = highW + 1000;
  } else {
    const lt1 = thresholds.runLt1Hr;
    const lt2 = thresholds.runLt2Hr;
    const lowHr = step.targetZone === "Z1" ? Math.round(lt1 * 0.78) : step.targetZone === "Z2" ? lt1 : lt2;
    const highHr = step.targetZone === "Z1" ? lt1 : step.targetZone === "Z2" ? lt2 : thresholds.maxHr;
    base.targetType = "heartRate";
    base.targetValue = 0;
    base.customTargetValueLow = Math.round(lowHr) + 100; // FIT HR offset (+100 bpm)
    base.customTargetValueHigh = Math.round(highHr) + 100;
  }

  return base;
}
