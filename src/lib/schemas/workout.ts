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

export const workoutLapSchema = z.object({
  index: z.number().int().positive(),
  startSec: z.number().nonnegative(),
  durationSec: z.number().nonnegative(),
  distanceM: z.number().nullable(),
  avgHr: z.number().nullable(),
  maxHr: z.number().nullable(),
  avgPaceSecKm: z.number().nullable(),
  avgPowerW: z.number().nullable(),
  avgCadence: z.number().nullable(),
  avgStrideLengthM: z.number().nullable(),
  avgVerticalOscCm: z.number().nullable(),
  avgVerticalRatioPct: z.number().nullable(),
  avgGctMs: z.number().nullable(),
  elevationGainM: z.number().nullable(),
});

export type WorkoutLapData = z.infer<typeof workoutLapSchema>;

export const workoutStreamsSchema = z.object({
  t: z.array(z.number()),
  hr: z.array(z.number().nullable()).optional(),
  power: z.array(z.number().nullable()).optional(),
  pace: z.array(z.number().nullable()).optional(),
  speed: z.array(z.number().nullable()).optional(),
  elev: z.array(z.number().nullable()).optional(),
  lat: z.array(z.number().nullable()).optional(),
  lon: z.array(z.number().nullable()).optional(),
  cadence: z.array(z.number().nullable()).optional(),
  strideLengthM: z.array(z.number().nullable()).optional(),
  verticalOscCm: z.array(z.number().nullable()).optional(),
  verticalRatioPct: z.array(z.number().nullable()).optional(),
  gctMs: z.array(z.number().nullable()).optional(),
  gctBalancePct: z.array(z.number().nullable()).optional(),
  lrBalancePct: z.array(z.number().nullable()).optional(),
  tempC: z.array(z.number().nullable()).optional(),
  laps: z.array(workoutLapSchema).optional(),
});

export type WorkoutStreamsData = z.infer<typeof workoutStreamsSchema>;

export const workoutBiomechanicsSchema = z.object({
  avgCadenceSpm: z.number().nullable(),
  avgStrideLengthM: z.number().nullable(),
  strideLengthSource: z.enum(["fit", "computed", "none"]),
  avgVerticalOscCm: z.number().nullable(),
  avgVerticalRatioPct: z.number().nullable(),
  avgGctMs: z.number().nullable(),
  avgGctBalancePct: z.number().nullable(),
  avgRunningPowerW: z.number().nullable(),
  avgBikeCadenceRpm: z.number().nullable(),
  avgLrBalancePct: z.number().nullable(),
  variabilityIndex: z.number().nullable(),
  avgTempC: z.number().nullable(),
});

export type WorkoutBiomechanicsData = z.infer<typeof workoutBiomechanicsSchema>;

export const workoutEconomySchema = z.object({
  beatsPerKm: z.number().nullable(),
  runningEconomyIndex: z.number().nullable(),
  runningCostWPerKgMs: z.number().nullable(),
  cyclingEfWPerBpm: z.number().nullable(),
  bikeWPerKg: z.number().nullable(),
});

export type WorkoutEconomyData = z.infer<typeof workoutEconomySchema>;

export const workoutDurabilitySchema = z.object({
  score: z.number().nullable(),
  isLongSession: z.boolean(),
  firstHalfAvgHr: z.number().nullable(),
  secondHalfAvgHr: z.number().nullable(),
  hrDriftPct: z.number().nullable(),
  firstHalfPaceSecKm: z.number().nullable(),
  secondHalfPaceSecKm: z.number().nullable(),
  paceDriftPct: z.number().nullable(),
  firstHalfPowerW: z.number().nullable(),
  secondHalfPowerW: z.number().nullable(),
  powerDriftPct: z.number().nullable(),
  firstHalfCadence: z.number().nullable(),
  secondHalfCadence: z.number().nullable(),
  cadenceDriftPct: z.number().nullable(),
  firstHalfStrideM: z.number().nullable(),
  secondHalfStrideM: z.number().nullable(),
  strideDriftPct: z.number().nullable(),
  firstHalfGctMs: z.number().nullable(),
  secondHalfGctMs: z.number().nullable(),
  gctDriftPct: z.number().nullable(),
});

export type WorkoutDurabilityData = z.infer<typeof workoutDurabilitySchema>;

export const workoutCurvesSchema = z.object({
  powerCurve: z.record(z.string(), z.number()).optional(),
  paceCurve: z.record(z.string(), z.number()).optional(),
  paceBinsSec: z.record(z.string(), z.number()).optional(),
  powerBinsSec: z.record(z.string(), z.number()).optional(),
  runKmPoints: z
    .array(
      z.object({
        kmIndex: z.number().int().positive(),
        paceSecKm: z.number(),
        gapSecKm: z.number(),
        hr: z.number(),
      })
    )
    .optional(),
  bikeBlockPoints: z
    .array(
      z.object({
        startMin: z.number().nonnegative(),
        powerW: z.number(),
        hr: z.number(),
      })
    )
    .optional(),
  runDistanceDecay: z
    .record(z.string(), z.object({ efSum: z.number(), hrSum: z.number(), count: z.number() }))
    .optional(),
  bikeKjDecay: z
    .record(z.string(), z.object({ efSum: z.number(), hrSum: z.number(), count: z.number() }))
    .optional(),
});

export type WorkoutCurvesData = z.infer<typeof workoutCurvesSchema>;

export const sportStepsSourceValues = [
  "fit_strides",
  "cadence_stream",
  "avg_cadence",
  "distance_fallback",
  "duration_fallback",
] as const;
export type SportStepsSource = (typeof sportStepsSourceValues)[number];

export const workoutEnergySchema = z.object({
  netKcal: z.number().nonnegative(),
  grossKcal: z.number().nonnegative(),
  bmrDeductedKcal: z.number().nonnegative(),
  method: z.string(),
  source: z.enum([
    "power_meter",
    "cycling_physics_streams",
    "cycling_physics_macro",
    "run_minetti_streams",
    "run_margaria_elev",
    "keytel_hr",
    "met",
  ]),
  estimatedWorkKj: z.number().nullable().optional(),
  elevationBonusKcal: z.number().nullable().optional(),
  equivalentFlatKm: z.number().nullable().optional(),
  referenceWeightKg: z.number().positive().optional(),
  sportSteps: z.number().int().nonnegative().nullable().optional(),
  sportStepsSource: z.enum(sportStepsSourceValues).nullable().optional(),
});

export type WorkoutEnergyData = z.infer<typeof workoutEnergySchema>;

export const tssSourceValues = ["power", "pace", "swim", "hr", "manual"] as const;
export type TssSource = (typeof tssSourceValues)[number];

export const workoutTssCandidatesSchema = z.object({
  power: z.object({ tss: z.number(), intensityFactor: z.number() }).optional(),
  pace: z.object({ tss: z.number(), intensityFactor: z.number() }).optional(),
  swim: z.object({ tss: z.number(), intensityFactor: z.number() }).optional(),
  hr: z.object({ tss: z.number(), intensityFactor: z.number() }).optional(),
});

export type WorkoutTssCandidates = z.infer<typeof workoutTssCandidatesSchema>;

export const workoutAnalyticsSchema = z.object({
  version: z.number().int(),
  zoneSec: z.object({
    z1: z.number().nonnegative(),
    z2: z.number().nonnegative(),
    z3: z.number().nonnegative(),
  }),
  zoneSource: z.enum(["power", "pace", "hr", "structure", "none"]),
  dominantZone: z.enum(ZONE_VALUES).optional(),
  tssSource: z.enum(tssSourceValues).optional(),
  tssSourceLocked: z.boolean().optional(),
  tssCandidates: workoutTssCandidatesSchema.optional(),
  decouplingPct: z.number().nullable(),
  efficiencyFactor: z.number().nullable(),
  mechanicalTonnageKg: z.number().nonnegative(),
  heavyStrengthSets: z.number().int().nonnegative(),
  neuromuscularMin: z.number().nonnegative(),
  biomechanics: workoutBiomechanicsSchema.optional(),
  economy: workoutEconomySchema.optional(),
  durability: workoutDurabilitySchema.optional(),
  curves: workoutCurvesSchema.optional(),
  energy: workoutEnergySchema.optional(),
});

export type WorkoutAnalyticsData = z.infer<typeof workoutAnalyticsSchema>;
