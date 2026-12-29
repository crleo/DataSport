import { z } from "zod";

export const SPORT_VALUES = [
  "run",
  "bike",
  "swim",
  "strength",
  "mobility",
  "other",
] as const;

export type SportType = (typeof SPORT_VALUES)[number];

export const SPORT_LABELS: Record<SportType, string> = {
  run: "Course à pied",
  bike: "Vélo",
  swim: "Natation",
  strength: "Musculation",
  mobility: "Mobilité",
  other: "Autre",
};

export const dejConstantsOverrideSchema = z
  .object({
    stepKcalPerKgKm: z.number().min(0.2).max(1.5).optional(),
    tefProtein: z.number().min(0).max(0.4).optional(),
    tefCarbsMeal: z.number().min(0).max(0.2).optional(),
    tefCarbsEffort: z.number().min(0).max(0.15).optional(),
    tefFat: z.number().min(0).max(0.15).optional(),
    tefFixedTau: z.number().min(0.02).max(0.2).optional(),
    margariaNetKcalPerKgKm: z.number().min(0.5).max(1.5).optional(),
    runStepsPerKm: z.number().min(600).max(1600).optional(),
    walkStepsPerMin: z.number().min(60).max(160).optional(),
    bikeMassKg: z.number().min(4).max(25).optional(),
    bikeCrr: z.number().min(0.002).max(0.02).optional(),
    bikeCdA: z.number().min(0.18).max(0.6).optional(),
  })
  .strict();

export type DejConstantsOverride = z.infer<typeof dejConstantsOverrideSchema>;

export const profileFormSchema = z.object({
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date YYYY-MM-DD requise"),
  sex: z.enum(["M", "F"]),
  heightCm: z.coerce.number().min(120).max(230),
  weightKg: z.coerce.number().min(35).max(180),
  goalName: z.string().max(120).optional().nullable(),
  goalDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .or(z.literal("")),
  goalSport: z.enum(SPORT_VALUES).optional().nullable().or(z.literal("")),
});

export const thresholdsFormSchema = z.object({
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  runLt1Hr: z.coerce.number().min(90).max(210),
  runLt2Hr: z.coerce.number().min(100).max(220),
  runLt1PaceSec: z.coerce.number().int().min(150).max(600),
  runLt2PaceSec: z.coerce.number().int().min(140).max(540),
  vdot: z.coerce.number().min(20).max(85),
  bikeLt1Hr: z.coerce.number().min(85).max(210),
  bikeLt2Hr: z.coerce.number().min(95).max(220),
  bikeLt1Watts: z.coerce.number().int().min(50).max(500),
  bikeLt2Watts: z.coerce.number().int().min(60).max(600),
  swimCssSec100m: z.coerce.number().int().min(60).max(240),
  restingHr: z.coerce.number().int().min(30).max(100),
  maxHr: z.coerce.number().int().min(130).max(230),
  note: z.string().max(200).optional().nullable(),
});

export const dejSettingsFormSchema = z.object({
  postureFactor: z.coerce.number().min(1.0).max(1.6),
  cyclingEfficiency: z.coerce.number().min(0.18).max(0.28),
  tefMode: z.enum(["fixed_point", "real_intake"]),
  targetProtGKg: z.coerce.number().min(0.8).max(3.0),
  minFatGKg: z.coerce.number().min(0.5).max(2.0),
  minFatDejPct: z.coerce.number().min(0.1).max(0.45),
  kcalOffset: z.coerce.number().int().min(-1500).max(2000),
  autoDeductSportSteps: z.boolean(),
  dejConstantsJson: z.string().optional().nullable(),
});
