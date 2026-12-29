import { addDays, diffDays, getWeekDates, todayIso } from "@/lib/date";
import { roundTo } from "@/lib/utils";
import type {
  AthleteHistoryCalibration,
  PlanDisciplineMode,
  PlanPhase,
  RichPlanBlock,
  RichPlanSession,
  TrainingMethod,
  TriathlonFormat,
  VolumeFocus,
  WeeklyPlanMetric,
} from "./plan-types";
import { TRIATHLON_SPECS } from "./plan-types";

export const PHASE_LABELS: Record<PlanPhase, string> = {
  base: "Base aérobie",
  build: "Développement",
  specific: "Spécifique course",
  recovery: "Assimilation",
  taper: "Affûtage",
};

export const PHASE_OBJECTIVES: Record<PlanPhase, string> = {
  base: "Construire un socle aérobie solide, renforcer la tolérance musculo-tendineuse et installer la régularité hebdomadaire.",
  build:
    "Monter progressivement en volume et introduire des blocs de qualité structurés pour élever les seuils LT1/LT2 et la puissance aérobie.",
  specific:
    "Reproduire les contraintes exactes de l'objectif (allure cible, enchaînements, dénivelé, nutrition) à volume pic maîtrisé.",
  recovery:
    "Semaine allégée (~25 % de charge en moins) indispensable pour assimiler les adaptations et prévenir le surentraînement.",
  taper:
    "Réduction progressive du volume (-30 à -50 %) en conservant de brefs rappels d'allure pour arriver avec une fraîcheur optimale (TSB positif) le jour J.",
};

/** Computes total weeks (4..24) and start Monday from either explicit durationWeeks or goalDate. */
export function resolvePlanTimeline(params: {
  goalDate: string;
  durationWeeks?: number | null;
  refToday?: string;
}): { totalWeeks: number; startMonday: string; effectiveGoalDate: string } {
  const ref = params.refToday ?? todayIso();
  const thisMonday = getWeekDates(ref)[0];

  if (params.durationWeeks && params.durationWeeks >= 4) {
    const totalWeeks = Math.min(24, Math.max(4, Math.round(params.durationWeeks)));
    const effectiveGoalDate = addDays(thisMonday, totalWeeks * 7 - 1);
    return { totalWeeks, startMonday: thisMonday, effectiveGoalDate };
  }

  const rawWeeks = Math.max(2, Math.ceil(diffDays(thisMonday, params.goalDate) / 7));
  const totalWeeks = Math.min(24, Math.max(2, rawWeeks));
  const startMonday =
    rawWeeks > totalWeeks
      ? addDays(getWeekDates(params.goalDate)[0], -(totalWeeks - 1) * 7)
      : thisMonday;
  return { totalWeeks, startMonday, effectiveGoalDate: params.goalDate };
}

/** Assigns macrocycle phases (Base -> Build -> Specific -> Taper with 3:1 recovery weeks). */
export function assignWeekPhases(params: {
  totalWeeks: number;
  distanceKm: number;
  triFormat?: TriathlonFormat | null;
}): PlanPhase[] {
  const { totalWeeks, distanceKm, triFormat } = params;
  const taperWeeks =
    triFormat
      ? totalWeeks >= 8
        ? TRIATHLON_SPECS[triFormat].minTaperWeeks
        : 1
      : totalWeeks >= 8 && distanceKm >= 35
        ? 2
        : 1;

  const phases: PlanPhase[] = [];
  for (let w = 0; w < totalWeeks; w++) {
    const weeksLeft = totalWeeks - 1 - w;
    if (weeksLeft < taperWeeks) {
      phases.push("taper");
    } else if (totalWeeks >= 6 && w > 0 && (w + 1) % 4 === 0 && weeksLeft >= taperWeeks + 1) {
      phases.push("recovery");
    } else if (w < Math.floor((totalWeeks - taperWeeks) * 0.35)) {
      phases.push("base");
    } else if (w < Math.floor((totalWeeks - taperWeeks) * 0.72)) {
      phases.push("build");
    } else {
      phases.push("specific");
    }
  }
  return phases;
}

/**
 * Computes weekly volume scale (0.45..1.0) safely calibrated to recent athlete volume/CTL
 * so Week 1 never jumps brutally above recent training load.
 */
export function computeWeeklyScaleCurve(params: {
  phases: PlanPhase[];
  maxHoursPerWeek: number;
  calibration?: AthleteHistoryCalibration | null;
  useHistoryCalibration: boolean;
}): { scales: number[]; calibrationSummary: string } {
  const { phases, maxHoursPerWeek, calibration, useHistoryCalibration } = params;
  const totalWeeks = phases.length;

  let startRatio = 0.74;
  let calibrationSummary = `Progression standard (74 % -> 100 % du budget cible de ${maxHoursPerWeek} h/sem) avec cycles 3:1 et affûtage.`;

  if (
    useHistoryCalibration &&
    calibration &&
    calibration.workoutsLast28d >= 4 &&
    calibration.recentWeeklyHours > 0.5
  ) {
    const observedRatio = calibration.recentWeeklyHours / Math.max(2, maxHoursPerWeek);
    // Start smoothly near recent baseline (clamped 0.55..0.92), ramping at max ~8-10%/wk
    startRatio = Math.min(0.92, Math.max(0.55, roundTo(observedRatio * 1.05, 2)));
    calibrationSummary = `Calibré sur tes 4 dernières semaines (moy. ${roundTo(calibration.recentWeeklyHours, 1)} h/sem, CTL ${Math.round(calibration.currentCtl)}) : démarrage sécurisé à ${Math.round(startRatio * 100)} % puis montée progressive.`;
  }

  const peakWeekIdx = Math.max(
    1,
    phases.reduce((last, p, i) => (p !== "taper" ? i : last), totalWeeks - 1)
  );

  const scales = phases.map((phase, w) => {
    const weeksLeft = totalWeeks - 1 - w;
    if (phase === "taper") {
      return weeksLeft === 0 ? 0.5 : 0.72;
    }
    const linear =
      peakWeekIdx > 0
        ? startRatio + (w / peakWeekIdx) * (1.0 - startRatio)
        : 0.92;
    if (phase === "recovery") {
      return Math.max(0.55, roundTo(linear * 0.74, 2));
    }
    return Math.min(1, roundTo(linear, 2));
  });

  return { scales, calibrationSummary };
}

/** Returns triathlon or multi-sport time budget weights by discipline based on VolumeFocus. */
export function getTriathlonVolumeWeights(
  format: TriathlonFormat,
  focus: VolumeFocus
): { swim: number; bike: number; run: number } {
  const base =
    format === "S"
      ? { swim: 0.24, bike: 0.44, run: 0.32 }
      : format === "M"
        ? { swim: 0.22, bike: 0.46, run: 0.32 }
        : format === "L"
          ? { swim: 0.18, bike: 0.52, run: 0.3 }
          : { swim: 0.16, bike: 0.54, run: 0.3 };

  if (focus === "balanced") return base;
  if (focus === "run") {
    return {
      swim: roundTo(base.swim * 0.85, 3),
      bike: roundTo(base.bike * 0.82, 3),
      run: roundTo(1 - base.swim * 0.85 - base.bike * 0.82, 3),
    };
  }
  if (focus === "bike") {
    return {
      swim: roundTo(base.swim * 0.85, 3),
      bike: roundTo(Math.min(0.64, base.bike + 0.11), 3),
      run: roundTo(1 - base.swim * 0.85 - Math.min(0.64, base.bike + 0.11), 3),
    };
  }
  // focus === "swim"
  const swim = roundTo(Math.min(0.36, base.swim + 0.12), 3);
  const bike = roundTo(base.bike * 0.88, 3);
  return { swim, bike, run: roundTo(1 - swim - bike, 3) };
}

/** Groups contiguous week phases into readable training blocks. */
export function buildBlocksFromPhases(params: {
  phases: PlanPhase[];
  startMonday: string;
  weeklyTss: number[];
  isTrail: boolean;
  disciplineMode: PlanDisciplineMode;
  triFormat?: TriathlonFormat | null;
}): RichPlanBlock[] {
  const { phases, startMonday, weeklyTss, isTrail, disciplineMode, triFormat } = params;
  const blocks: RichPlanBlock[] = [];
  let blockStart = 0;

  for (let w = 0; w < phases.length; w++) {
    const isLast = w === phases.length - 1;
    const nextDiff = !isLast && phases[w + 1] !== phases[w];
    if (isLast || nextDiff) {
      const phase = phases[w];
      const slice = weeklyTss.slice(blockStart, w + 1);
      const avgTss = Math.round(
        slice.reduce((acc, v) => acc + v, 0) / Math.max(1, slice.length)
      );
      const specificLabel =
        disciplineMode === "triathlon"
          ? `Spécifique Triathlon ${triFormat ?? "M"} & Briques`
          : isTrail
            ? "Spécifique Trail & D+"
            : "Spécifique Allure Course";
      const nameMap: Record<PlanPhase, string> = {
        base: "Fondation aérobie",
        build: "Développement & Charge",
        specific: specificLabel,
        recovery: "Semaine d'assimilation",
        taper: "Affûtage & Fraîcheur",
      };
      blocks.push({
        name: nameMap[phase],
        phase,
        startDate: addDays(startMonday, blockStart * 7),
        endDate: addDays(startMonday, w * 7 + 6),
        targetWeeklyTss: Math.max(60, avgTss),
        objectiveText: PHASE_OBJECTIVES[phase],
      });
      blockStart = w + 1;
    }
  }
  return blocks;
}

/** Computes per-week volume, zone distribution (Z1/Z2/Z3), TSS and projected CTL/ATL/TSB. */
export function computeWeeklyMetrics(params: {
  totalWeeks: number;
  startMonday: string;
  phases: PlanPhase[];
  blocks: RichPlanBlock[];
  sessions: RichPlanSession[];
  initialCtl?: number;
  initialAtl?: number;
}): WeeklyPlanMetric[] {
  const { totalWeeks, startMonday, phases, blocks, sessions } = params;
  let ctl = params.initialCtl ?? 35;
  let atl = params.initialAtl ?? 35;

  const metrics: WeeklyPlanMetric[] = [];
  for (let w = 0; w < totalWeeks; w++) {
    const weekStart = addDays(startMonday, w * 7);
    const weekEnd = addDays(weekStart, 6);
    const weekSessions = sessions.filter((s) => s.weekStart === weekStart);
    const block = blocks.find((b) => weekStart >= b.startDate && weekStart <= b.endDate);

    const bySportMin = { run: 0, bike: 0, swim: 0, strength: 0, other: 0 };
    const zoneMin = { z1: 0, z2: 0, z3: 0 };
    let totalMin = 0;
    let totalTss = 0;

    for (const s of weekSessions) {
      totalMin += s.plannedDurationMin;
      totalTss += s.plannedTss;
      if (s.sport === "run") bySportMin.run += s.plannedDurationMin;
      else if (s.sport === "bike") bySportMin.bike += s.plannedDurationMin;
      else if (s.sport === "swim") bySportMin.swim += s.plannedDurationMin;
      else if (s.sport === "strength" || s.sport === "mobility") {
        bySportMin.strength += s.plannedDurationMin;
      } else {
        bySportMin.other += s.plannedDurationMin;
      }

      if (s.structure && s.structure.length > 0) {
        for (const step of s.structure) {
          if (step.type === "repeat") continue;
          const m = (step.durationSec ?? 0) / 60;
          if (step.targetZone === "Z2") zoneMin.z2 += m;
          else if (step.targetZone === "Z3") zoneMin.z3 += m;
          else zoneMin.z1 += m;
        }
      } else {
        zoneMin.z1 += s.plannedDurationMin;
      }
    }

    // Simulate daily Banister CTL (42d) & ATL (7d) over the 7 days of the week
    const dailyAvgTss = totalTss / 7;
    for (let d = 0; d < 7; d++) {
      ctl = ctl + (dailyAvgTss - ctl) / 42;
      atl = atl + (dailyAvgTss - atl) / 7;
    }

    const zoneSum = Math.max(1, zoneMin.z1 + zoneMin.z2 + zoneMin.z3);
    metrics.push({
      weekIndex: w,
      weekStart,
      phase: phases[w],
      blockName: block?.name ?? PHASE_LABELS[phases[w]],
      sessionCount: weekSessions.length,
      totalMin: Math.round(totalMin),
      totalHours: roundTo(totalMin / 60, 1),
      totalTss: Math.round(totalTss),
      bySportMin: {
        run: Math.round(bySportMin.run),
        bike: Math.round(bySportMin.bike),
        swim: Math.round(bySportMin.swim),
        strength: Math.round(bySportMin.strength),
        other: Math.round(bySportMin.other),
      },
      zoneMin: {
        z1: Math.round(zoneMin.z1),
        z2: Math.round(zoneMin.z2),
        z3: Math.round(zoneMin.z3),
      },
      zonePct: {
        z1: Math.round((zoneMin.z1 / zoneSum) * 100),
        z2: Math.round((zoneMin.z2 / zoneSum) * 100),
        z3: Math.round((zoneMin.z3 / zoneSum) * 100),
      },
      projectedCtl: roundTo(ctl, 1),
      projectedAtl: roundTo(atl, 1),
      projectedTsb: roundTo(ctl - atl, 1),
    });
    void weekEnd;
  }

  return metrics;
}

export function buildMethodSummaryText(
  method: TrainingMethod,
  useDoubleDay: boolean
): string {
  if (method === "double_threshold") {
    return useDoubleDay
      ? "Double Seuil norvégien (bi-quotidien AM LT1 + PM LT2 intégré sur les semaines de charge) : maximise le temps passé aux seuils aérobie/lactique avec un stress physiologique maîtrisé."
      : "Double Seuil adaptatif (2 séances seuil LT1/LT2 contrôlées par semaine sur jours espacés) : accumule du volume qualitatif autour des seuils sans épuiser le système nerveux.";
  }
  if (method === "pyramidal") {
    return "Modèle Pyramidal (~75 % Z1 / ~17 % Z2 / ~8 % Z3) : progression structurée vers le seuil et l'allure spécifique, particulièrement efficace sur les efforts soutenus et longues distances.";
  }
  return "Modèle Polarisé 80/20 (~80 % Z1 / ~5 % Z2 / ~15 % Z3) : séparation nette entre endurance très facile et intensité haute ciblée (VO2max/VMA) pour optimiser l'adaptation aérobie sans fatigue résiduelle.";
}
