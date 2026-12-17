import { z } from "zod";

export const nutritionEntryFormSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  label: z.string().min(1, "Libellé requis").max(160),
  entryType: z.enum(["macros", "direct_kcal", "effort_carbs"]),
  source: z.enum(["manual", "favorite", "ai_photo", "ai_text"]).default("manual"),
  proteinG: z.coerce.number().min(0).max(500).default(0),
  carbsMealG: z.coerce.number().min(0).max(1000).default(0),
  carbsEffortG: z.coerce.number().min(0).max(600).default(0),
  fatG: z.coerce.number().min(0).max(400).default(0),
  directKcal: z.coerce.number().min(0).max(8000).default(0),
  compositionNote: z.string().max(1000).optional().nullable(),
});

export const nutritionFavoriteFormSchema = z.object({
  name: z.string().min(1).max(120),
  entryType: z.enum(["macros", "direct_kcal", "effort_carbs"]),
  proteinG: z.coerce.number().min(0).max(500).default(0),
  carbsMealG: z.coerce.number().min(0).max(1000).default(0),
  carbsEffortG: z.coerce.number().min(0).max(600).default(0),
  fatG: z.coerce.number().min(0).max(400).default(0),
  directKcal: z.coerce.number().min(0).max(8000).default(0),
});

export const dailyMetActivityFormSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  compendiumCode: z.string().max(32).optional().nullable(),
  label: z.string().min(1).max(200),
  category: z.string().min(1).max(100),
  met: z.coerce.number().min(1.0).max(25.0),
  durationMin: z.coerce.number().int().min(1).max(1440),
  isAmbulatory: z.boolean().default(false),
});

export const dailyNutritionOverridesSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tefModeOverride: z.enum(["fixed_point", "real_intake"]).nullable().optional(),
  kcalOffsetOverride: z.coerce.number().int().min(-1500).max(2000).nullable().optional(),
  autoDeductStepsOverride: z.boolean().nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
});

export const aiMealEstimateSchema = z.object({
  label: z.string(),
  caloriesKcal: z.number().nonnegative(),
  proteinG: z.number().nonnegative(),
  carbsG: z.number().nonnegative(),
  fatG: z.number().nonnegative(),
  composition: z.array(z.string()).default([]),
  confidence: z.enum(["high", "medium", "low"]),
  notes: z.string(),
});

export type AiMealEstimate = z.infer<typeof aiMealEstimateSchema>;
