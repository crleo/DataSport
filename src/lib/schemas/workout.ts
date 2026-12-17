import { z } from "zod";
import { SPORT_VALUES } from "./settings";

export const ZONE_VALUES = ["Z1", "Z2", "Z3"] as const;
export type ZoneKey = (typeof ZONE_VALUES)[number];

/**
 * Unified WorkoutStep schema (1 level of repetition max)
 * Shared across Calendar, Templates, Coach AI JSON import, and V2.1 Plans/FIT export.
 */
export const leafStepSchema = z.object({
  type: z.enum(["warmup", "active", "recovery", "cooldown"]),
  label: z.string().max(120).optional(),
  durationSec: z.number().int().positive().max(43200).optional(),
  distanceM: z.number().positive().max(300000).optional(),
  targetZone: z.enum(ZONE_VALUES).default("Z1"),
  targetPaceSecKm: z.number().positive().optional(),
  targetPowerW: z.number().positive().optional(),
  targetHr: z.number().positive().optional(),
  notes: z.string().max(240).optional(),
});

export const repeatStepSchema = z.object({
  type: z.literal("repeat"),
  label: z.string().max(120).optional(),
  repeats: z.number().int().min(2).max(50),
  steps: z.array(leafStepSchema).min(1).max(8),
});

export const workoutStepSchema = z.discriminatedUnion("type", [
  leafStepSchema,
  repeatStepSchema,
]);

export const workoutStepsArraySchema = z.array(workoutStepSchema).max(40);

export type LeafWorkoutStep = z.infer<typeof leafStepSchema>;
export type RepeatWorkoutStep = z.infer<typeof repeatStepSchema>;
export type WorkoutStep = z.infer<typeof workoutStepSchema>;

/** Lightweight strength/mobility tracking for mechanical tonnage & heavy sets. */
export const strengthSetSchema = z.object({
  exercise: z.string().min(1).max(100),
  region: z.enum(["lower", "upper", "core", "full", "mobility"]).default("full"),
  sets: z.number().int().min(1).max(30),
  reps: z.number().int().min(1).max(200),
  loadKg: z.number().min(0).max(500).default(0),
  rpe: z.number().min(1).max(10).optional(),
});

export const strengthSetsArraySchema = z.array(strengthSetSchema).max(40);
export type StrengthSet = z.infer<typeof strengthSetSchema>;

export const workoutFormSchema = z.object({
  id: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sport: z.enum(SPORT_VALUES),
  status: z.enum(["planned", "completed", "skipped"]).default("planned"),
  title: z.string().min(1, "Titre requis").max(160),
  notes: z.string().max(2000).optional().nullable(),
  plannedDurationSec: z.coerce.number().int().min(0).max(86400).optional().nullable(),
  plannedDistanceM: z.coerce.number().min(0).max(500000).optional().nullable(),
  plannedElevationM: z.coerce.number().min(0).max(15000).optional().nullable(),
  plannedTss: z.coerce.number().min(0).max(1500).optional().nullable(),
  durationSec: z.coerce.number().int().min(0).max(86400).optional().nullable(),
  distanceM: z.coerce.number().min(0).max(500000).optional().nullable(),
  elevationGainM: z.coerce.number().min(0).max(15000).optional().nullable(),
  avgHr: z.coerce.number().min(40).max(230).optional().nullable(),
  avgPowerW: z.coerce.number().min(0).max(1500).optional().nullable(),
  rpe: z.coerce.number().int().min(1).max(10).optional().nullable(),
  structure: workoutStepsArraySchema.optional().nullable(),
  strengthSets: strengthSetsArraySchema.optional().nullable(),
});

export const coachWorkoutImportSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sport: z.enum(SPORT_VALUES),
  title: z.string().min(1).max(160),
  notes: z.string().max(2000).optional(),
  plannedDurationSec: z.number().int().positive().optional(),
  plannedDistanceM: z.number().positive().optional(),
  plannedTss: z.number().nonnegative().optional(),
  structure: workoutStepsArraySchema.optional(),
  strengthSets: strengthSetsArraySchema.optional(),
});

export type CoachWorkoutImport = z.infer<typeof coachWorkoutImportSchema>;

export const wellnessFormSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sleepDurationMin: z.coerce.number().int().min(0).max(1440).optional().nullable(),
  sleepQuality: z.coerce.number().int().min(1).max(5).optional().nullable(),
  restingHr: z.coerce.number().int().min(30).max(120).optional().nullable(),
  hrvMs: z.coerce.number().min(5).max(300).optional().nullable(),
  energy: z.coerce.number().int().min(1).max(5).optional().nullable(),
  soreness: z.coerce.number().int().min(1).max(5).optional().nullable(),
  weightKg: z.coerce.number().min(35).max(180).optional().nullable(),
  rawSteps: z.coerce.number().int().min(0).max(150000).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

export const workoutStreamsSchema = z.object({
  t: z.array(z.number()),
  hr: z.array(z.number().nullable()).optional(),
  power: z.array(z.number().nullable()).optional(),
  pace: z.array(z.number().nullable()).optional(),
  speed: z.array(z.number().nullable()).optional(),
  elev: z.array(z.number().nullable()).optional(),
  cadence: z.array(z.number().nullable()).optional(),
});

export type WorkoutStreamsData = z.infer<typeof workoutStreamsSchema>;

export const workoutAnalyticsSchema = z.object({
  version: z.number().int(),
  zoneSec: z.object({
    z1: z.number().nonnegative(),
    z2: z.number().nonnegative(),
    z3: z.number().nonnegative(),
  }),
  zoneSource: z.enum(["power", "pace", "hr", "structure", "none"]),
  decouplingPct: z.number().nullable(),
  efficiencyFactor: z.number().nullable(),
  mechanicalTonnageKg: z.number().nonnegative(),
  heavyStrengthSets: z.number().int().nonnegative(),
  neuromuscularMin: z.number().nonnegative(),
});

export type WorkoutAnalyticsData = z.infer<typeof workoutAnalyticsSchema>;
