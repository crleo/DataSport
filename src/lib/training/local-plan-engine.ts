import { addDays, todayIso } from "@/lib/date";
import type { AdaptedWeekProposal } from "@/lib/ai/plan-generator";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStep } from "@/lib/schemas/workout";
import {
  TRAINING_METHOD_LABELS,
  TRIATHLON_SPECS,
  VOLUME_FOCUS_LABELS,
  type AthleteHistoryCalibration,
  type CrossTrainSport,
  type LocalPhysiologySnapshot,
  type PlanBuilderInput,
  type PlanDisciplineMode,
  type RichPlanDraft,
  type RichPlanSession,
  type TrainingMethod,
  type TriathlonFormat,
  type VolumeFocus,
} from "./plan-types";
import {
  assignWeekPhases,
  buildBlocksFromPhases,
  buildMethodSummaryText,
  computeWeeklyMetrics,
  computeWeeklyScaleCurve,
  getTriathlonVolumeWeights,
  resolvePlanTimeline,
} from "./periodization";
import {
  buildEasyOrCrossSession,
  buildFullAthleteZoneText,
  buildLongSession,
  buildQualitySession,
  buildStrengthSession,
  buildZoneReference,
  estimateSessionTss,
  makeSteps,
  type BuiltSessionTemplate,
} from "./workout-library";

export type {
  AthleteHistoryCalibration,
  LocalPhysiologySnapshot,
  PlanBuilderInput,
  RichPlanDraft,
};
export type PlanGenerationInput = PlanBuilderInput;

function resolveDisciplineMode(input: PlanBuilderInput): PlanDisciplineMode {
  if (input.disciplineMode) return input.disciplineMode;
  if (input.triathlonFormat || input.sport === "other") return "triathlon";
  if (input.sport === "bike") return "bike";
  return "run_trail";
}

function distributeDurations(totalMin: number, weights: number[], minEach = 30, maxEach = 240): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  return weights.map((w) =>
    Math.min(maxEach, Math.max(minEach, Math.round((totalMin * w) / sum)))
  );
}

/**
 * Advanced deterministic physiological plan engine:
 * - Polarized / Pyramidal / Adaptive Double Threshold
 * - Run/Trail, Bike, Triathlon (S / M / L / XL)
 * - Volume Focus (Balanced / Run / Bike / Swim)
 * - CTL / 4-week history calibration + full pedagogical explanations
 */
export function generateLocalTrainingPlan(
  input: PlanBuilderInput,
  phys: LocalPhysiologySnapshot,
  refToday = todayIso(),
  calibration?: AthleteHistoryCalibration | null
): RichPlanDraft {
  const disciplineMode = resolveDisciplineMode(input);
  const isTri = disciplineMode === "triathlon";
  const triFormat: TriathlonFormat | null = isTri
    ? (input.triathlonFormat ?? "M")
    : null;
  const method: TrainingMethod = input.method ?? "polarized";
  const volumeFocus: VolumeFocus = input.volumeFocus ?? "balanced";
  const crossSport: CrossTrainSport = input.crossTrainSport ?? "bike";
  const isTrail = disciplineMode === "run_trail" && (input.elevationGainM ?? 0) >= 500;

  const effectiveDistanceKm =
    input.distanceKm ??
    (triFormat
      ? TRIATHLON_SPECS[triFormat].totalKm
      : disciplineMode === "bike"
        ? 120
        : 21.1);

  const { totalWeeks, startMonday, effectiveGoalDate } = resolvePlanTimeline({
    goalDate: input.goalDate,
    durationWeeks: input.durationWeeks,
    refToday,
  });

  const phases = assignWeekPhases({
    totalWeeks,
    distanceKm: effectiveDistanceKm,
    triFormat,
  });

  const maxHours = Math.min(30, Math.max(2, input.maxHoursPerWeek));
  const { scales, calibrationSummary } = computeWeeklyScaleCurve({
    phases,
    maxHoursPerWeek: maxHours,
    calibration,
    useHistoryCalibration: input.useHistoryCalibration ?? true,
  });

  // Resolve target weekly session counts
  const fallbackTotal = Math.min(14, Math.max(2, input.sessionsPerWeek ?? 4));
  const triDefaults = triFormat ? TRIATHLON_SPECS[triFormat].defaultSessions : null;

  let targetRun = 0;
  let targetBike = 0;
  let targetSwim = 0;
  let targetStrength = 0;
  let targetCross = 0;

  if (isTri && triDefaults) {
    targetSwim = input.swimSessions ?? triDefaults.swim;
    targetBike = input.bikeSessions ?? triDefaults.bike;
    targetRun = input.runSessions ?? triDefaults.run;
    targetStrength =
      input.strengthSessions ?? (input.includeStrength === false ? 0 : triDefaults.strength);
  } else if (disciplineMode === "bike") {
    targetStrength =
      input.strengthSessions ?? (input.includeStrength ? 1 : 0);
    targetCross =
      input.crossTrainSessions ?? (input.includeCrossTraining ? 1 : 0);
    targetBike =
      input.bikeSessions ?? Math.max(2, fallbackTotal - targetStrength - targetCross);
  } else {
    targetStrength =
      input.strengthSessions ?? (input.includeStrength ? 1 : 0);
    targetCross =
      input.crossTrainSessions ?? (input.includeCrossTraining ? 1 : 0);
    targetRun =
      input.runSessions ?? Math.max(2, fallbackTotal - targetStrength - targetCross);
  }

  const totalWeeklySessions =
    targetRun + targetBike + targetSwim + targetStrength + targetCross;
  const allowDoubleDay =
    method === "double_threshold" &&
    (input.allowDoubleDay ?? (totalWeeklySessions >= 6 || maxHours >= 8));

  const sessions: RichPlanSession[] = [];
  const weeklyTssTotals: number[] = [];
  const dayOffsets = [1, 3, 5, 6, 2, 4, 0];
  let seq = 0;

  for (let w = 0; w < totalWeeks; w++) {
    const phase = phases[w];
    const weekStart = addDays(startMonday, w * 7);
    const isFinalRaceWeek = phase === "taper" && w === totalWeeks - 1;
    const weekBudgetMin = Math.max(90, Math.round(maxHours * 60 * scales[w]));

    const weekStrengthCount = isFinalRaceWeek ? 0 : targetStrength;
    const strengthMinTotal = weekStrengthCount * (phase === "taper" || phase === "recovery" ? 25 : 40);
    const enduranceBudgetMin = Math.max(75, weekBudgetMin - strengthMinTotal);

    const planned: BuiltSessionTemplate[] = [];

    if (isTri && triFormat) {
      const weights = getTriathlonVolumeWeights(triFormat, volumeFocus);
      const swimCount = isFinalRaceWeek ? Math.min(1, targetSwim) : targetSwim;
      const bikeCount = isFinalRaceWeek ? Math.min(2, targetBike) : targetBike;
      const runCount = isFinalRaceWeek ? Math.min(2, targetRun) : targetRun;

      const activeWeightSum =
        (swimCount > 0 ? weights.swim : 0) +
        (bikeCount > 0 ? weights.bike : 0) +
        (runCount > 0 ? weights.run : 0) || 1;
      const swimBudget = swimCount > 0 ? Math.round((enduranceBudgetMin * weights.swim) / activeWeightSum) : 0;
      const bikeBudget = bikeCount > 0 ? Math.round((enduranceBudgetMin * weights.bike) / activeWeightSum) : 0;
      const runBudget = runCount > 0 ? Math.max(35, enduranceBudgetMin - swimBudget - bikeBudget) : 0;

      // Swim sessions
      if (swimCount > 0) {
        const durs = distributeDurations(
          swimBudget,
          Array.from({ length: swimCount }, (_, i) => (i === 0 ? 1.15 : 0.95)),
          30,
          75
        );
        for (let i = 0; i < swimCount; i++) {
          if (i === 0) {
            planned.push(
              buildQualitySession({
                sport: "swim",
                phase,
                method,
                weekIndex: w,
                durationMin: durs[i],
                isTrail: false,
                raceName: input.raceName,
                phys,
              })
            );
          } else {
            planned.push(
              buildEasyOrCrossSession({
                sport: "swim",
                durationMin: durs[i],
                isRecoverySlot: i === swimCount - 1 && swimCount >= 3,
                phys,
              })
            );
          }
        }
      }

      // Bike sessions
      if (bikeCount > 0) {
        const bikeWeights = Array.from({ length: bikeCount }, (_, i) =>
          i === 0 ? 1.55 : i === 1 ? 1.05 : 0.85
        );
        const durs = distributeDurations(bikeBudget, bikeWeights, 40, 260);
        for (let i = 0; i < bikeCount; i++) {
          if (i === 0) {
            planned.push(
              buildLongSession({
                sport: "bike",
                phase,
                durationMin: durs[i],
                isTrail: false,
                isTriathlon: true,
                triFormat,
                phys,
              })
            );
          } else if (i === 1) {
            planned.push(
              buildQualitySession({
                sport: "bike",
                phase,
                method,
                weekIndex: w,
                durationMin: durs[i],
                isTrail: false,
                raceName: input.raceName,
                phys,
                slotKind: method === "double_threshold" ? "secondary_lt1" : "primary",
              })
            );
          } else {
            planned.push(
              buildEasyOrCrossSession({
                sport: "bike",
                durationMin: durs[i],
                isRecoverySlot: i === bikeCount - 1,
                phys,
              })
            );
          }
        }
      }

      // Run sessions
      if (runCount > 0) {
        const runWeights = Array.from({ length: runCount }, (_, i) =>
          i === 0 ? 1.15 : i === 1 ? 1.35 : 0.85
        );
        const durs = distributeDurations(runBudget, runWeights, 30, 140);
        for (let i = 0; i < runCount; i++) {
          if (i === 0) {
            planned.push(
              buildQualitySession({
                sport: "run",
                phase,
                method,
                weekIndex: w,
                durationMin: durs[i],
                isTrail: false,
                raceName: input.raceName,
                phys,
                slotKind: method === "double_threshold" ? "secondary_lt2" : "primary",
              })
            );
          } else if (i === 1) {
            planned.push(
              buildLongSession({
                sport: "run",
                phase,
                durationMin: durs[i],
                isTrail: false,
                isTriathlon: true,
                triFormat,
                phys,
              })
            );
          } else {
            planned.push(
              buildEasyOrCrossSession({
                sport: "run",
                durationMin: durs[i],
                isRecoverySlot: i === runCount - 1,
                withStrides: i === 2 && phase !== "taper",
                phys,
              })
            );
          }
        }
      }
    } else {
      // Mono-sport Run/Trail OR Bike with explicit cross-training and strength counts
      const primarySport: "run" | "bike" = disciplineMode === "bike" ? "bike" : "run";
      const rawPrimaryCount = primarySport === "bike" ? targetBike : targetRun;
      const primaryCount = isFinalRaceWeek
        ? Math.max(2, Math.min(3, rawPrimaryCount - 1))
        : Math.max(1, rawPrimaryCount);
      const crossCount = isFinalRaceWeek ? Math.min(1, targetCross) : targetCross;

      // Focus weighting between primary sport and cross training
      const crossShareBase = crossCount > 0 ? Math.min(0.45, crossCount / (primaryCount + crossCount + 0.5)) : 0;
      const crossShare =
        volumeFocus === "bike" && primarySport === "run" && crossCount > 0
          ? Math.min(0.55, crossShareBase + 0.12)
          : volumeFocus === "swim" && crossCount > 0
            ? Math.min(0.45, crossShareBase + 0.1)
            : volumeFocus === "run" && primarySport === "run"
              ? crossShareBase * 0.78
              : crossShareBase;

      const crossBudget = crossCount > 0 ? Math.round(enduranceBudgetMin * crossShare) : 0;
      const primaryBudget = Math.max(45, enduranceBudgetMin - crossBudget);

      const useSecondThreshold =
        method === "double_threshold" &&
        phase !== "taper" &&
        phase !== "recovery" &&
        primaryCount >= 3;

      const pWeights = Array.from({ length: primaryCount }, (_, i) => {
        if (i === 0) return 1.15; // quality 1
        if (i === 1) return 1.5; // long run/ride
        if (i === 2 && useSecondThreshold) return 1.05; // quality 2 (LT2)
        return 0.85;
      });
      const pDurs = distributeDurations(
        primaryBudget,
        pWeights,
        30,
        primarySport === "bike" ? 240 : isTrail ? 180 : 145
      );

      for (let i = 0; i < primaryCount; i++) {
        if (i === 0) {
          const s = buildQualitySession({
            sport: primarySport,
            phase,
            method,
            weekIndex: w,
            durationMin: pDurs[i],
            isTrail,
            raceName: input.raceName,
            phys,
            slotKind: useSecondThreshold ? "secondary_lt1" : "primary",
          });
          if (useSecondThreshold && allowDoubleDay) {
            s.daySlot = "AM";
            s.title = `[Matin] ${s.title}`;
          }
          planned.push(s);
        } else if (i === 1) {
          planned.push(
            buildLongSession({
              sport: primarySport,
              phase,
              durationMin: pDurs[i],
              isTrail,
              isTriathlon: false,
              phys,
            })
          );
        } else if (i === 2 && useSecondThreshold) {
          const s = buildQualitySession({
            sport: primarySport,
            phase,
            method,
            weekIndex: w,
            durationMin: pDurs[i],
            isTrail,
            raceName: input.raceName,
            phys,
            slotKind: "secondary_lt2",
          });
          if (allowDoubleDay) {
            s.daySlot = "PM";
            s.title = `[Soir] ${s.title}`;
          }
          planned.push(s);
        } else {
          planned.push(
            buildEasyOrCrossSession({
              sport: primarySport,
              durationMin: pDurs[i],
              isRecoverySlot: i === primaryCount - 1 && primaryCount >= 4,
              withStrides: primarySport === "run" && i === 2 && phase !== "taper",
              phys,
            })
          );
        }
      }

      // Cross-training sessions
      if (crossCount > 0) {
        const cDurs = distributeDurations(
          crossBudget,
          Array.from({ length: crossCount }, () => 1),
          35,
          120
        );
        for (let i = 0; i < crossCount; i++) {
          const cSport: "bike" | "swim" =
            crossSport === "swim"
              ? "swim"
              : crossSport === "mix"
                ? i % 2 === 0
                  ? "bike"
                  : "swim"
                : primarySport === "bike"
                  ? "swim"
                  : "bike";
          planned.push(
            buildEasyOrCrossSession({
              sport: cSport,
              durationMin: cDurs[i],
              isRecoverySlot: false,
              isCrossTraining: true,
              phys,
            })
          );
        }
      }
    }

    // Strength sessions
    for (let i = 0; i < weekStrengthCount; i++) {
      planned.push(
        buildStrengthSession({
          isTrail,
          isTriathlon: isTri,
          phase,
          variantIndex: w + i,
        })
      );
    }

    let weekTss = 0;
    let dayCursor = 0;
    let doubleDayOffset: number | null = null;

    planned.forEach((item) => {
      let offset: number;
      if (item.daySlot === "AM") {
        offset = 1; // Tuesday AM
        doubleDayOffset = offset;
      } else if (item.daySlot === "PM" && doubleDayOffset !== null) {
        offset = doubleDayOffset; // Same day Tuesday PM
      } else {
        offset = dayOffsets[dayCursor % dayOffsets.length];
        if (doubleDayOffset !== null && offset === doubleDayOffset) {
          dayCursor++;
          offset = dayOffsets[dayCursor % dayOffsets.length];
        }
        dayCursor++;
      }

      const tss = estimateSessionTss(item.min, item.intensity);
      weekTss += tss;

      sessions.push({
        id: `local-${seq++}`,
        weekStart,
        date: input.isFlexible ? weekStart : addDays(weekStart, offset),
        sport: item.sport,
        title: item.title,
        plannedDurationMin: item.min,
        plannedTss: tss,
        notes: item.notes,
        structure: item.structure,
        purposeCategory: item.purposeCategory,
        purposeExplanation: item.purposeExplanation,
        daySlot: item.daySlot,
      });
    });

    weeklyTssTotals.push(weekTss);
  }

  const blocks = buildBlocksFromPhases({
    phases,
    startMonday,
    weeklyTss: weeklyTssTotals,
    isTrail,
    disciplineMode,
    triFormat,
  });

  const weeklyMetrics = computeWeeklyMetrics({
    totalWeeks,
    startMonday,
    phases,
    blocks,
    sessions,
    initialCtl: calibration?.currentCtl,
    initialAtl: calibration?.currentAtl,
  });

  const zoneRef = isTri
    ? buildFullAthleteZoneText(phys)
    : buildZoneReference(disciplineMode === "bike" ? "bike" : "run", phys);

  const methodExplain = buildMethodSummaryText(method, allowDoubleDay);
  const focusNote =
    isTri || volumeFocus !== "balanced"
      ? ` Répartition : ${VOLUME_FOCUS_LABELS[volumeFocus]}.`
      : "";

  const planObjectiveText = isTri && triFormat
    ? `Préparation Triathlon ${TRIATHLON_SPECS[triFormat].label} (${TRIATHLON_SPECS[triFormat].swimM}m nat / ${TRIATHLON_SPECS[triFormat].bikeKm} km vélo / ${TRIATHLON_SPECS[triFormat].runKm} km course) sur ${totalWeeks} semaines jusqu'au ${effectiveGoalDate}.${focusNote} L'objectif est de construire l'endurance multi-sports, la résistance en transition (briques) et d'arriver frais le jour J.`
    : `Préparation ${input.raceName} (${effectiveDistanceKm} km${isTrail ? `, ${Math.round(input.elevationGainM ?? 0)}m D+` : ""}) sur ${totalWeeks} semaines jusqu'au ${effectiveGoalDate} selon le modèle ${TRAINING_METHOD_LABELS[method]}.${focusNote}`;

  const summary = `Plan ${TRAINING_METHOD_LABELS[method]} sur ${totalWeeks} semaines (${sessions.length} séances, max ${maxHours} h/sem${triFormat ? `, Tri ${triFormat}` : ""}) calibré sur tes seuils (${zoneRef}).`;

  return {
    summary,
    planName: input.raceName,
    sport: isTri ? "other" : disciplineMode === "bike" ? "bike" : "run",
    goalDate: effectiveGoalDate,
    distanceKm: effectiveDistanceKm,
    elevationGainM: input.elevationGainM ?? null,
    location: input.location ?? null,
    isFlexible: input.isFlexible,
    metadata: {
      disciplineMode,
      triathlonFormat: triFormat,
      method,
      volumeFocus,
      maxHoursPerWeek: maxHours,
      totalWeeks,
      allowDoubleDay,
      planObjectiveText,
      methodologyExplanation: methodExplain,
      calibrationSummary,
      zoneReferenceText: zoneRef,
      weeklyMetrics,
    },
    blocks,
    sessions,
  };
}

export type LocalAdaptPreset = "busy" | "fatigue" | "more_time" | "cross_train";

export function adaptWeekLocally(input: {
  preset: LocalAdaptPreset;
  pendingTargets: Array<{
    sport: SportType;
    title: string;
    plannedDurationMin: number;
    plannedTss: number;
    notes?: string | null;
    structure?: WorkoutStep[];
  }>;
}): AdaptedWeekProposal {
  const base = input.pendingTargets;

  if (input.preset === "busy") {
    const keepCount = Math.max(1, base.length - 1);
    const sorted = [...base].sort((a, b) => b.plannedTss - a.plannedTss).slice(0, keepCount);
    const sessions =
      sorted.length > 0
        ? sorted.map((s) => {
            const nextMin = Math.max(25, Math.round(s.plannedDurationMin * 0.82));
            return {
              sport: s.sport,
              title: `${s.title} (format court)`,
              plannedDurationMin: nextMin,
              plannedTss: Math.max(20, Math.round(s.plannedTss * 0.82)),
              notes: "Version condensée pour semaine chargée",
              structure: makeSteps([
                { type: "warmup", min: 10, zone: "Z1" },
                { type: "active", min: Math.max(10, nextMin - 15), zone: "Z2" },
                { type: "cooldown", min: 5, zone: "Z1" },
              ]),
            };
          })
        : [
            {
              sport: "run" as SportType,
              title: "Séance express entretien Z1-Z2",
              plannedDurationMin: 35,
              plannedTss: 32,
              notes: "Format court semaine chargée",
              structure: makeSteps([{ type: "active", min: 35, zone: "Z1" }]),
            },
          ];
    return {
      rationale:
        "Semaine allégée : 1 créneau supprimé et durées réduites (~18 %) en conservant les séances prioritaires.",
      sessions,
    };
  }

  if (input.preset === "fatigue") {
    const sessions =
      base.length > 0
        ? base.map((s) => {
            const nextMin = Math.max(25, Math.round(s.plannedDurationMin * 0.75));
            return {
              sport: s.sport === "strength" ? "mobility" : s.sport,
              title:
                s.sport === "strength"
                  ? "Mobilité & récupération active"
                  : `Récupération facile Z1 (ex: ${s.title.slice(0, 26)})`,
              plannedDurationMin: nextMin,
              plannedTss: estimateSessionTss(nextMin, "easy"),
              notes: "Intensité retirée — rester strictement en Z1 confortable",
              structure: makeSteps([{ type: "active", min: nextMin, zone: "Z1", label: "Z1 récupération" }]),
            };
          })
        : [
            {
              sport: "mobility" as SportType,
              title: "Mobilité & étirements doux",
              plannedDurationMin: 25,
              plannedTss: 12,
              notes: "Priorité à la récupération",
              structure: makeSteps([{ type: "active", min: 25, zone: "Z1" }]),
            },
          ];
    return {
      rationale:
        "Mode récupération : intensités Z2/Z3 converties en endurance douce Z1 et volume réduit de 25 %.",
      sessions,
    };
  }

  if (input.preset === "cross_train") {
    let swapped = false;
    const sessions = base.map((s) => {
      if (!swapped && s.sport === "run") {
        swapped = true;
        const bikeMin = Math.min(120, Math.round(s.plannedDurationMin * 1.15));
        return {
          sport: "bike" as SportType,
          title: "Vélo endurance croisée Z1 (sans impact)",
          plannedDurationMin: bikeMin,
          plannedTss: estimateSessionTss(bikeMin, "easy"),
          notes: `Remplace « ${s.title} » pour préserver les articulations`,
          structure: makeSteps([{ type: "active", min: bikeMin, zone: "Z1", label: "Vélo Z1 souple" }]),
        };
      }
      return {
        sport: s.sport,
        title: s.title,
        plannedDurationMin: s.plannedDurationMin,
        plannedTss: s.plannedTss,
        notes: s.notes ?? undefined,
        structure: s.structure,
      };
    });
    if (!swapped) {
      sessions.push({
        sport: "bike",
        title: "Vélo croisé aérobie Z1",
        plannedDurationMin: 60,
        plannedTss: 44,
        notes: "Décharge articulaire en endurance fondamentale",
        structure: makeSteps([{ type: "active", min: 60, zone: "Z1" }]),
      });
    }
    return {
      rationale:
        "Sport croisé : une séance course à impact est basculée sur du vélo Z1 équivalent pour soulager les jambes.",
      sessions,
    };
  }

  const sessions = [
    ...base.map((s) => ({
      sport: s.sport,
      title: s.title,
      plannedDurationMin: s.plannedDurationMin,
      plannedTss: s.plannedTss,
      notes: s.notes ?? undefined,
      structure: s.structure,
    })),
    {
      sport: (base[0]?.sport ?? "run") as SportType,
      title: "Bonus endurance fondamentale Z1",
      plannedDurationMin: 45,
      plannedTss: 33,
      notes: "Volume aérobie facile supplémentaire sans fatigue excessive",
      structure: makeSteps([{ type: "active", min: 45, zone: "Z1", label: "EF facile Z1" }]),
    },
  ];
  return {
    rationale:
      "Ajout d'un créneau d'endurance fondamentale Z1 (45 min) pour capitaliser sur ta disponibilité.",
    sessions,
  };
}
