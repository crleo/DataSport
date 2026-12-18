import { addDays, diffDays, getWeekDates, todayIso } from "@/lib/date";
import type { AdaptedWeekProposal, GeneratedPlanDraft } from "@/lib/ai/plan-generator";
import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStep } from "@/lib/schemas/workout";
import { formatPace } from "@/lib/utils";

export interface LocalPhysiologySnapshot {
  runLt1PaceSec: number;
  runLt2PaceSec: number;
  bikeLt1Watts: number;
  bikeLt2Watts: number;
  swimCssSec100m: number;
}

export interface PlanGenerationInput {
  raceName: string;
  sport: SportType;
  goalDate: string;
  distanceKm?: number | null;
  elevationGainM?: number | null;
  location?: string | null;
  sessionsPerWeek: number;
  maxHoursPerWeek: number;
  includeStrength: boolean;
  includeCrossTraining: boolean;
  isFlexible: boolean;
  constraints?: string;
}

type Phase = "base" | "build" | "specific" | "taper" | "recovery";

function makeSteps(
  parts: Array<{
    type: "warmup" | "active" | "recovery" | "cooldown";
    min: number;
    zone: "Z1" | "Z2" | "Z3";
    label?: string;
  }>
): WorkoutStep[] {
  return parts
    .filter((p) => p.min > 0)
    .map((p) => ({
      type: p.type,
      durationSec: Math.round(p.min * 60),
      targetZone: p.zone,
      label: p.label,
    }));
}

function estimateTss(durationMin: number, intensity: "easy" | "tempo" | "hard" | "strength"): number {
  const factor =
    intensity === "hard"
      ? 1.18
      : intensity === "tempo"
        ? 0.98
        : intensity === "strength"
          ? 0.6
          : 0.72;
  return Math.max(15, Math.round(durationMin * factor));
}

function buildZoneHint(sport: SportType, phys: LocalPhysiologySnapshot): string {
  if (sport === "bike") {
    return `Z1 < ${phys.bikeLt1Watts}W · Z2 ${phys.bikeLt1Watts}-${phys.bikeLt2Watts}W · Z3 > ${phys.bikeLt2Watts}W`;
  }
  if (sport === "swim") {
    return `CSS ${Math.floor(phys.swimCssSec100m / 60)}:${String(phys.swimCssSec100m % 60).padStart(2, "0")}/100m`;
  }
  return `Z1 > ${formatPace(phys.runLt1PaceSec)} · Z2 ${formatPace(phys.runLt2PaceSec)}-${formatPace(phys.runLt1PaceSec)} · Z3 < ${formatPace(phys.runLt2PaceSec)}`;
}

/**
 * 100% deterministic, zero-API physiological training plan generator (80/20 polarized, 3 zones).
 */
export function generateLocalTrainingPlan(
  input: PlanGenerationInput,
  phys: LocalPhysiologySnapshot,
  refToday = todayIso()
): GeneratedPlanDraft {
  const thisMonday = getWeekDates(refToday)[0];
  const rawWeeks = Math.max(2, Math.ceil(diffDays(thisMonday, input.goalDate) / 7));
  const totalWeeks = Math.min(16, Math.max(2, rawWeeks));
  const startMonday =
    rawWeeks > totalWeeks
      ? addDays(getWeekDates(input.goalDate)[0], -(totalWeeks - 1) * 7)
      : thisMonday;

  const isTrail = input.sport === "run" && (input.elevationGainM ?? 0) >= 500;
  const isTri = input.sport === "other";
  const distKm = input.distanceKm ?? (input.sport === "bike" ? 120 : 21.1);
  const maxMinBudget = Math.max(120, Math.round(input.maxHoursPerWeek * 60));
  const sessionsTarget = Math.min(8, Math.max(2, input.sessionsPerWeek));
  const zoneHint = buildZoneHint(input.sport === "other" ? "run" : input.sport, phys);

  // Assign a phase to every week
  const weekPhases: Phase[] = [];
  for (let w = 0; w < totalWeeks; w++) {
    const weeksLeft = totalWeeks - 1 - w;
    if (weeksLeft === 0 || (totalWeeks >= 8 && weeksLeft === 1 && distKm >= 35)) {
      weekPhases.push("taper");
    } else if (w > 0 && (w + 1) % 4 === 0 && weeksLeft >= 2) {
      weekPhases.push("recovery");
    } else if (w < Math.floor(totalWeeks * 0.35)) {
      weekPhases.push("base");
    } else if (w < Math.floor(totalWeeks * 0.72)) {
      weekPhases.push("build");
    } else {
      weekPhases.push("specific");
    }
  }

  // Group contiguous weeks into readable blocks (merging single recovery weeks into their block label or standalone)
  const blocks: GeneratedPlanDraft["blocks"] = [];
  let blockStart = 0;
  for (let w = 0; w < totalWeeks; w++) {
    const isLast = w === totalWeeks - 1;
    const nextDiff = !isLast && weekPhases[w + 1] !== weekPhases[w];
    if (isLast || nextDiff) {
      const phase = weekPhases[w];
      const loadFactor =
        phase === "taper"
          ? 0.58
          : phase === "recovery"
            ? 0.74
            : phase === "base"
              ? 0.82
              : phase === "build"
                ? 0.94
                : 1.0;
      const targetWeeklyTss = Math.round(maxMinBudget * 0.82 * loadFactor);
      const phaseNames: Record<Phase, string> = {
        base: "Fondation aérobie",
        build: "Développement & Seuil",
        specific: isTrail ? "Spécifique Trail & D+" : "Spécifique Allure Course",
        recovery: "Semaine d'assimilation",
        taper: "Affûtage & Fraîcheur",
      };
      blocks.push({
        name: phaseNames[phase],
        phase,
        startDate: addDays(startMonday, blockStart * 7),
        endDate: addDays(startMonday, w * 7 + 6),
        targetWeeklyTss,
      });
      blockStart = w + 1;
    }
  }

  const dayOffsets = [1, 3, 5, 6, 2, 4, 0];
  const sessions: GeneratedPlanDraft["sessions"] = [];
  let seq = 0;

  for (let w = 0; w < totalWeeks; w++) {
    const phase = weekPhases[w];
    const weekStart = addDays(startMonday, w * 7);
    const progression = totalWeeks > 2 ? 0.76 + (w / Math.max(1, totalWeeks - 2)) * 0.24 : 0.9;
    const weekScale =
      phase === "taper"
        ? w === totalWeeks - 1
          ? 0.5
          : 0.7
        : phase === "recovery"
          ? 0.74
          : Math.min(1, progression);

    const weekBudgetMin = Math.max(90, Math.round(maxMinBudget * weekScale));
    const weekSessionsCount =
      phase === "taper" && w === totalWeeks - 1
        ? Math.max(2, Math.min(3, sessionsTarget - 1))
        : sessionsTarget;

    const plannedThisWeek: Array<{
      sport: SportType;
      title: string;
      min: number;
      intensity: "easy" | "tempo" | "hard" | "strength";
      notes: string;
      structure: WorkoutStep[];
    }> = [];

    const primarySport: SportType = isTri ? "run" : input.sport;

    // 1. Key quality session (Z2 threshold or Z3 VO2max / hills)
    const qualityMin = Math.min(
      Math.max(40, Math.round(weekBudgetMin * 0.24)),
      primarySport === "bike" ? 90 : 70
    );
    const workMin = Math.max(12, Math.round(qualityMin * 0.45));
    const warmMin = Math.max(10, Math.round((qualityMin - workMin) * 0.55));
    const coolMin = Math.max(8, qualityMin - workMin - warmMin);

    if (phase === "taper") {
      plannedThisWeek.push({
        sport: primarySport,
        title: "Rappel d'allure court (fraîcheur)",
        min: Math.min(45, qualityMin),
        intensity: "tempo",
        notes: `3×4 min en Z2 souple, récup complète · ${zoneHint}`,
        structure: makeSteps([
          { type: "warmup", min: 15, zone: "Z1", label: "Échauffement facile" },
          { type: "active", min: 12, zone: "Z2", label: "3×4' allure cible" },
          { type: "cooldown", min: 13, zone: "Z1", label: "Retour au calme" },
        ]),
      });
    } else if (phase === "base" || phase === "recovery") {
      plannedThisWeek.push({
        sport: primarySport,
        title:
          primarySport === "bike"
            ? "Tempo / Sweet-Spot Z2"
            : isTrail
              ? "Côtes courtes dynamiques"
              : "Tempo aérobie Z2",
        min: qualityMin,
        intensity: "tempo",
        notes: `${zoneHint}`,
        structure: makeSteps([
          { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement Z1" },
          { type: "active", min: workMin, zone: "Z2", label: "Blocs Z2 maîtrisés" },
          { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
        ]),
      });
    } else if (phase === "build") {
      const isVmaWeek = w % 2 === 1;
      plannedThisWeek.push({
        sport: primarySport,
        title: isVmaWeek
          ? primarySport === "bike"
            ? "Intervalles PMA Z3 (5×3 min)"
            : isTrail
              ? "Puissance en côte Z3 (8×2 min)"
              : "Fractionné Z3 (6×3 min)"
          : primarySport === "bike"
            ? "Seuil FTP Z2 (3×12 min)"
            : "Seuil LT2 Z2 (3×10 min)",
        min: qualityMin,
        intensity: isVmaWeek ? "hard" : "tempo",
        notes: `${zoneHint}`,
        structure: makeSteps([
          { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement progressif" },
          {
            type: "active",
            min: Math.round(workMin * 0.7),
            zone: isVmaWeek ? "Z3" : "Z2",
            label: isVmaWeek ? "Intervalles Z3" : "Blocs au seuil Z2",
          },
          { type: "recovery", min: Math.round(workMin * 0.3), zone: "Z1", label: "Récupérations Z1" },
          { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
        ]),
      });
    } else {
      plannedThisWeek.push({
        sport: primarySport,
        title: isTrail
          ? "Spécifique Trail : enchaînement montées/descentes"
          : `Allure spécifique ${input.raceName.slice(0, 28)}`,
        min: qualityMin,
        intensity: "tempo",
        notes: `Travail à l'allure objectif · ${zoneHint}`,
        structure: makeSteps([
          { type: "warmup", min: warmMin, zone: "Z1", label: "Échauffement Z1" },
          { type: "active", min: workMin, zone: "Z2", label: "Blocs allure spécifique" },
          { type: "cooldown", min: coolMin, zone: "Z1", label: "Retour au calme" },
        ]),
      });
    }

    // 2. Long endurance session (Z1, with Z2 finish in specific phase)
    const longMin = Math.min(
      Math.max(55, Math.round(weekBudgetMin * 0.34)),
      primarySport === "bike" ? 210 : isTrail ? 165 : distKm >= 40 ? 135 : 105
    );
    const hasSpecificFinish = phase === "specific" && longMin >= 70;
    plannedThisWeek.push({
      sport: isTri ? "bike" : primarySport,
      title: isTrail
        ? "Sortie longue vallonnée (D+)"
        : primarySport === "bike" || isTri
          ? "Sortie longue endurance vélo"
          : hasSpecificFinish
            ? "Sortie longue + final allure cible"
            : "Sortie longue endurance fondamentale",
      min: longMin,
      intensity: hasSpecificFinish ? "tempo" : "easy",
      notes: isTrail
        ? "Rando-course en côtes, nutrition & hydratation testées"
        : `Majorité en Z1 confortable · ${zoneHint}`,
      structure: hasSpecificFinish
        ? makeSteps([
            { type: "active", min: longMin - 25, zone: "Z1", label: "Endurance Z1" },
            { type: "active", min: 15, zone: "Z2", label: "Final Z2" },
            { type: "cooldown", min: 10, zone: "Z1", label: "Retour au calme" },
          ])
        : makeSteps([{ type: "active", min: longMin, zone: "Z1", label: "Endurance Z1 continue" }]),
    });

    // 3. Optional strength session (except final taper week)
    if (input.includeStrength && weekSessionsCount >= 3 && !(phase === "taper" && w === totalWeeks - 1)) {
      plannedThisWeek.push({
        sport: "strength",
        title: isTrail ? "Renforcement trail (gainage & excentrique)" : "Renforcement musculaire & gainage",
        min: 35,
        intensity: "strength",
        notes: "Squats unilatéraux, fentes, gainage, proprioception",
        structure: makeSteps([
          { type: "warmup", min: 5, zone: "Z1", label: "Mobilité articulaire" },
          { type: "active", min: 25, zone: "Z1", label: "Circuit PPG / force" },
          { type: "cooldown", min: 5, zone: "Z1", label: "Étirements légers" },
        ]),
      });
    }

    // 4. Fill remaining slots with polarized Z1 aerobic / cross-training / tri sessions
    const remainingSlots = Math.max(0, weekSessionsCount - plannedThisWeek.length);
    const usedMin = plannedThisWeek.reduce((acc, s) => acc + s.min, 0);
    const leftMin = Math.max(remainingSlots * 35, weekBudgetMin - usedMin);

    for (let i = 0; i < remainingSlots; i++) {
      const slotMin = Math.min(90, Math.max(35, Math.round(leftMin / remainingSlots)));
      let slotSport: SportType = primarySport;
      let slotTitle = "Endurance fondamentale Z1";
      let slotNotes = `Allure très souple en aisance respiratoire · ${zoneHint}`;

      if (isTri && i === 0) {
        slotSport = "swim";
        slotTitle = "Natation technique & endurance CSS";
        slotNotes = buildZoneHint("swim", phys);
      } else if ((input.includeCrossTraining || isTri) && i === remainingSlots - 1 && primarySport === "run") {
        slotSport = "bike";
        slotTitle = "Vélo récupération / croisé Z1";
        slotNotes = `Décharge articulaire en moulinant · ${buildZoneHint("bike", phys)}`;
      } else if (i === 1 && primarySport === "run" && phase !== "taper") {
        slotTitle = "Footing Z1 + 6 lignes droites";
        slotNotes = "Relâchement technique en fin de footing (6×15s rapides, récup 45s)";
      }

      plannedThisWeek.push({
        sport: slotSport,
        title: slotTitle,
        min: slotMin,
        intensity: "easy",
        notes: slotNotes,
        structure: makeSteps([{ type: "active", min: slotMin, zone: "Z1", label: "Endurance Z1" }]),
      });
    }

    plannedThisWeek.forEach((item, idx) => {
      const offset = dayOffsets[idx % dayOffsets.length];
      sessions.push({
        id: `local-${seq++}`,
        weekStart,
        date: input.isFlexible ? weekStart : addDays(weekStart, offset),
        sport: item.sport,
        title: item.title,
        plannedDurationMin: item.min,
        plannedTss: estimateTss(item.min, item.intensity),
        notes: item.notes,
        structure: item.structure,
      });
    });
  }

  return {
    summary: `Plan polarisé 3 zones sur ${totalWeeks} semaines (${sessions.length} séances, max ${input.maxHoursPerWeek} h/sem) calibré sur tes seuils actuels (${zoneHint}).`,
    planName: input.raceName,
    sport: input.sport,
    goalDate: input.goalDate,
    distanceKm: input.distanceKm ?? null,
    elevationGainM: input.elevationGainM ?? null,
    location: input.location ?? null,
    isFlexible: input.isFlexible,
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
    // Keep longest / highest TSS sessions first, trimmed by 18%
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
              plannedTss: estimateTss(nextMin, "easy"),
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
          plannedTss: estimateTss(bikeMin, "easy"),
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

  // "more_time"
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
    rationale: "Ajout d'un créneau d'endurance fondamentale Z1 (45 min) pour capitaliser sur ta disponibilité.",
    sessions,
  };
}
