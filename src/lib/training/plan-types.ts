import type { SportType } from "@/lib/schemas/settings";
import type { WorkoutStep } from "@/lib/schemas/workout";

export type PlanDisciplineMode = "run_trail" | "bike" | "triathlon";
export type TriathlonFormat = "S" | "M" | "L" | "XL";
export type TrainingMethod = "polarized" | "pyramidal" | "double_threshold";
export type VolumeFocus = "balanced" | "run" | "bike" | "swim";
export type CrossTrainSport = "bike" | "swim" | "mix";
export type PlanPhase = "base" | "build" | "specific" | "taper" | "recovery";

export type SessionPurpose =
  | "recovery"
  | "aerobic"
  | "lt1_threshold"
  | "lt2_threshold"
  | "speed_vo2"
  | "race_specific"
  | "brick"
  | "strength"
  | "technique";

export const TRAINING_METHOD_LABELS: Record<TrainingMethod, string> = {
  polarized: "Polarisé (80/20)",
  pyramidal: "Pyramidal",
  double_threshold: "Double Seuil",
};

export const TRAINING_METHOD_DESCRIPTIONS: Record<TrainingMethod, string> = {
  polarized:
    "~80 % du temps en endurance douce (Z1) et ~20 % en haute intensité ciblée (Z3 / VMA), avec très peu de zone grise (Z2). Maximise l'adaptation mitochondriale et VO2max en limitant la fatigue chronique.",
  pyramidal:
    "Base aérobie majoritaire (~75 % Z1), volume notable au tempo/seuil (~15–18 % Z2) et touches d'intensité haute (~7–10 % Z3). Idéal pour préparer les longues distances (Semi, Marathon, Tri M/L/XL).",
  double_threshold:
    "Approche norvégienne centrée sur l'accumulation de volume contrôlé autour de LT1 et LT2 (2 séances seuil maîtrisées par semaine, avec journée bi-quotidienne AM/PM dès que le volume le permet) sans excès de stress lactique.",
};

export const VOLUME_FOCUS_LABELS: Record<VolumeFocus, string> = {
  balanced: "Équilibré",
  run: "Focus Course à pied",
  bike: "Focus Vélo",
  swim: "Focus Natation",
};

export const TRIATHLON_SPECS: Record<
  TriathlonFormat,
  {
    label: string;
    swimM: number;
    bikeKm: number;
    runKm: number;
    totalKm: number;
    defaultHours: number;
    defaultSessions: { swim: number; bike: number; run: number; strength: number };
    minTaperWeeks: number;
  }
> = {
  S: {
    label: "Sprint (S)",
    swimM: 750,
    bikeKm: 20,
    runKm: 5,
    totalKm: 25.8,
    defaultHours: 6,
    defaultSessions: { swim: 2, bike: 2, run: 2, strength: 1 },
    minTaperWeeks: 1,
  },
  M: {
    label: "Olympique (M)",
    swimM: 1500,
    bikeKm: 40,
    runKm: 10,
    totalKm: 51.5,
    defaultHours: 8,
    defaultSessions: { swim: 2, bike: 3, run: 2, strength: 1 },
    minTaperWeeks: 1,
  },
  L: {
    label: "Half / 70.3 (L)",
    swimM: 1900,
    bikeKm: 90,
    runKm: 21.1,
    totalKm: 113,
    defaultHours: 11,
    defaultSessions: { swim: 2, bike: 3, run: 3, strength: 1 },
    minTaperWeeks: 2,
  },
  XL: {
    label: "Full / Ironman (XL)",
    swimM: 3800,
    bikeKm: 180,
    runKm: 42.2,
    totalKm: 226,
    defaultHours: 15,
    defaultSessions: { swim: 3, bike: 4, run: 3, strength: 1 },
    minTaperWeeks: 2,
  },
};

export const PURPOSE_META: Record<
  SessionPurpose,
  { label: string; shortLabel: string; colorHex: string; badgeClass: string }
> = {
  recovery: {
    label: "Récupération active",
    shortLabel: "Récup",
    colorHex: "#6ee7b7",
    badgeClass: "border-emerald-400/40 bg-emerald-500/10 text-emerald-500",
  },
  aerobic: {
    label: "Développement aérobie",
    shortLabel: "Aérobie",
    colorHex: "#34d399",
    badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
  lt1_threshold: {
    label: "Seuil aérobie (LT1)",
    shortLabel: "Seuil LT1",
    colorHex: "#fbbf24",
    badgeClass: "border-amber-400/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  lt2_threshold: {
    label: "Seuil lactique (LT2)",
    shortLabel: "Seuil LT2",
    colorHex: "#f59e0b",
    badgeClass: "border-amber-500/50 bg-amber-500/20 text-amber-600 dark:text-amber-300",
  },
  speed_vo2: {
    label: "Vitesse / VMA / VO2max",
    shortLabel: "Vitesse",
    colorHex: "#f43f5e",
    badgeClass: "border-rose-500/40 bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
  race_specific: {
    label: "Allure spécifique course",
    shortLabel: "Spécifique",
    colorHex: "#8b5cf6",
    badgeClass: "border-violet-500/40 bg-violet-500/15 text-violet-600 dark:text-violet-400",
  },
  brick: {
    label: "Enchaînement Brique",
    shortLabel: "Brique",
    colorHex: "#0ea5e9",
    badgeClass: "border-sky-500/40 bg-sky-500/15 text-sky-600 dark:text-sky-400",
  },
  strength: {
    label: "Renforcement & PPG",
    shortLabel: "Renfo",
    colorHex: "#a78bfa",
    badgeClass: "border-purple-400/40 bg-purple-500/15 text-purple-600 dark:text-purple-300",
  },
  technique: {
    label: "Technique & Économie",
    shortLabel: "Technique",
    colorHex: "#06b6d4",
    badgeClass: "border-cyan-500/40 bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
  },
};

export interface LocalPhysiologySnapshot {
  runLt1PaceSec: number;
  runLt2PaceSec: number;
  bikeLt1Watts: number;
  bikeLt2Watts: number;
  swimCssSec100m: number;
  runLt1Hr?: number;
  runLt2Hr?: number;
  vdot?: number;
}

export interface AthleteHistoryCalibration {
  currentCtl: number;
  currentAtl: number;
  recentWeeklyHours: number;
  recentWeeklyTss: number;
  workoutsLast28d: number;
}

export interface PlanBuilderInput {
  raceName: string;
  disciplineMode?: PlanDisciplineMode;
  sport: SportType;
  goalDate: string;
  durationWeeks?: number | null;
  distanceKm?: number | null;
  elevationGainM?: number | null;
  location?: string | null;
  triathlonFormat?: TriathlonFormat | null;
  method?: TrainingMethod;
  allowDoubleDay?: boolean;
  volumeFocus?: VolumeFocus;
  maxHoursPerWeek: number;
  // Granular session counts (supersedes sessionsPerWeek when provided)
  sessionsPerWeek?: number;
  runSessions?: number;
  bikeSessions?: number;
  swimSessions?: number;
  strengthSessions?: number;
  crossTrainSessions?: number;
  crossTrainSport?: CrossTrainSport;
  // Legacy booleans preserved for backward compatibility
  includeStrength?: boolean;
  includeCrossTraining?: boolean;
  useHistoryCalibration?: boolean;
  isFlexible: boolean;
  constraints?: string;
}

export interface WeeklyPlanMetric {
  weekIndex: number;
  weekStart: string;
  phase: PlanPhase;
  blockName: string;
  sessionCount: number;
  totalMin: number;
  totalHours: number;
  totalTss: number;
  bySportMin: {
    run: number;
    bike: number;
    swim: number;
    strength: number;
    other: number;
  };
  zoneMin: { z1: number; z2: number; z3: number };
  zonePct: { z1: number; z2: number; z3: number };
  projectedCtl: number;
  projectedAtl: number;
  projectedTsb: number;
}

export interface RichPlanSession {
  id: string;
  weekStart: string;
  date: string;
  sport: SportType;
  title: string;
  plannedDurationMin: number;
  plannedTss: number;
  notes?: string;
  structure?: WorkoutStep[];
  purposeCategory: SessionPurpose;
  purposeExplanation: string;
  daySlot?: "AM" | "PM";
}

export interface RichPlanBlock {
  name: string;
  phase: PlanPhase;
  startDate: string;
  endDate: string;
  targetWeeklyTss: number;
  objectiveText: string;
}

export interface PlanMetadataSnapshot {
  disciplineMode: PlanDisciplineMode;
  triathlonFormat?: TriathlonFormat | null;
  method: TrainingMethod;
  volumeFocus: VolumeFocus;
  maxHoursPerWeek: number;
  totalWeeks: number;
  allowDoubleDay: boolean;
  planObjectiveText: string;
  methodologyExplanation: string;
  calibrationSummary: string;
  zoneReferenceText: string;
  weeklyMetrics: WeeklyPlanMetric[];
}

export interface RichPlanDraft {
  summary: string;
  planName: string;
  sport: SportType;
  goalDate: string;
  distanceKm?: number | null;
  elevationGainM?: number | null;
  location?: string | null;
  isFlexible: boolean;
  metadata: PlanMetadataSnapshot;
  blocks: RichPlanBlock[];
  sessions: RichPlanSession[];
}
