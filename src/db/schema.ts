import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

// 1. Profil athlète unifié (singleton id = 1)
export const athleteProfile = sqliteTable("athlete_profile", {
  id: integer("id").primaryKey().default(1),
  // Anthropométrie
  birthDate: text("birth_date").notNull().default("1992-01-01"),
  sex: text("sex", { enum: ["M", "F"] }).notNull().default("M"),
  heightCm: real("height_cm").notNull().default(178),
  weightKg: real("weight_kg").notNull().default(70),
  // Seuils actuels 3 zones (< LT1 / LT1-LT2 / > LT2)
  runLt1Hr: real("run_lt1_hr").notNull().default(148),
  runLt2Hr: real("run_lt2_hr").notNull().default(172),
  runLt1PaceSec: integer("run_lt1_pace_sec").notNull().default(300),
  runLt2PaceSec: integer("run_lt2_pace_sec").notNull().default(245),
  vdot: real("vdot").notNull().default(50),
  bikeLt1Hr: real("bike_lt1_hr").notNull().default(140),
  bikeLt2Hr: real("bike_lt2_hr").notNull().default(165),
  bikeLt1Watts: integer("bike_lt1_watts").notNull().default(200),
  bikeLt2Watts: integer("bike_lt2_watts").notNull().default(265),
  swimCssSec100m: integer("swim_css_sec_100m").notNull().default(105),
  restingHr: integer("resting_hr").notNull().default(48),
  maxHr: integer("max_hr").notNull().default(190),
  // Constantes Nutrition / DEJ v4.1
  postureFactor: real("posture_factor").notNull().default(1.1),
  cyclingEfficiency: real("cycling_efficiency").notNull().default(0.23),
  tefMode: text("tef_mode", { enum: ["fixed_point", "real_intake"] })
    .notNull()
    .default("fixed_point"),
  targetProtGKg: real("target_prot_g_kg").notNull().default(1.8),
  minFatGKg: real("min_fat_g_kg").notNull().default(1.1),
  minFatDejPct: real("min_fat_dej_pct").notNull().default(0.2),
  kcalOffset: integer("kcal_offset").notNull().default(0),
  autoDeductSportSteps: integer("auto_deduct_sport_steps", { mode: "boolean" })
    .notNull()
    .default(true),
  dejConstantsJson: text("dej_constants_json"),
  // Objectif courant (bandeau J-XX)
  goalName: text("goal_name"),
  goalDate: text("goal_date"),
  goalSport: text("goal_sport", {
    enum: ["run", "bike", "swim", "strength", "mobility", "other"],
  }),
  // Surcharge optionnelle IA (jamais exportée dans les backups JSON)
  aiProvider: text("ai_provider", { enum: ["gemini", "openai_compat"] })
    .notNull()
    .default("gemini"),
  geminiApiKeyOverride: text("gemini_api_key_override"),
  geminiModelOverride: text("gemini_model_override"),
  openaiBaseUrl: text("openai_base_url"),
  openaiApiKeyOverride: text("openai_api_key_override"),
  openaiModel: text("openai_model"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 2. Historique des seuils physiologiques
export const thresholdHistory = sqliteTable("threshold_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  effectiveDate: text("effective_date").notNull().unique(),
  runLt1Hr: real("run_lt1_hr").notNull(),
  runLt2Hr: real("run_lt2_hr").notNull(),
  runLt1PaceSec: integer("run_lt1_pace_sec").notNull(),
  runLt2PaceSec: integer("run_lt2_pace_sec").notNull(),
  bikeLt1Hr: real("bike_lt1_hr").notNull(),
  bikeLt2Hr: real("bike_lt2_hr").notNull(),
  bikeLt1Watts: integer("bike_lt1_watts").notNull(),
  bikeLt2Watts: integer("bike_lt2_watts").notNull(),
  swimCssSec100m: integer("swim_css_sec_100m").notNull(),
  restingHr: integer("resting_hr").notNull(),
  maxHr: integer("max_hr").notNull(),
  note: text("note"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 3. Tokens OAuth dynamiques (Strava)
export const oauthTokens = sqliteTable("oauth_tokens", {
  provider: text("provider").primaryKey(),
  athleteExternalId: text("athlete_external_id"),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  expiresAt: integer("expires_at").notNull(),
  scope: text("scope"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 4. Séances d'entraînement
export const workouts = sqliteTable(
  "workouts",
  {
    id: text("id").primaryKey(),
    date: text("date").notNull(),
    startedAt: text("started_at"),
    sport: text("sport", {
      enum: ["run", "bike", "swim", "strength", "mobility", "other"],
    }).notNull(),
    status: text("status", {
      enum: ["planned", "completed", "skipped"],
    })
      .notNull()
      .default("planned"),
    title: text("title").notNull(),
    notes: text("notes"),
    plannedDurationSec: integer("planned_duration_sec"),
    plannedDistanceM: real("planned_distance_m"),
    plannedElevationM: real("planned_elevation_m"),
    plannedTss: real("planned_tss"),
    structureJson: text("structure_json"),
    durationSec: integer("duration_sec"),
    movingDurationSec: integer("moving_duration_sec"),
    distanceM: real("distance_m"),
    elevationGainM: real("elevation_gain_m"),
    avgHr: real("avg_hr"),
    maxHr: real("max_hr"),
    avgPowerW: real("avg_power_w"),
    normalizedPowerW: real("normalized_power_w"),
    workKj: real("work_kj"),
    avgPaceSecKm: real("avg_pace_sec_km"),
    ngpSecKm: real("ngp_sec_km"),
    avgCadence: real("avg_cadence"),
    tss: real("tss"),
    intensityFactor: real("intensity_factor"),
    trimp: real("trimp"),
    rpe: integer("rpe"),
    srpe: real("srpe"),
    caloriesKcal: real("calories_kcal"),
    strengthSetsJson: text("strength_sets_json"),
    analyticsVersion: integer("analytics_version").notNull().default(0),
    analyticsJson: text("analytics_json"),
    source: text("source", {
      enum: ["manual", "fit", "gpx", "tcx", "strava", "ai_import"],
    })
      .notNull()
      .default("manual"),
    externalId: text("external_id"),
    fileHash: text("file_hash"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("workouts_date_sport_idx").on(table.date, table.sport),
    index("workouts_status_date_idx").on(table.status, table.date),
    uniqueIndex("workouts_source_external_uidx")
      .on(table.source, table.externalId)
      .where(sql`${table.externalId} IS NOT NULL`),
    uniqueIndex("workouts_file_hash_uidx")
      .on(table.fileHash)
      .where(sql`${table.fileHash} IS NOT NULL`),
  ]
);

// 5. Séries temporelles des séances (1:1 paresseux)
export const workoutStreams = sqliteTable("workout_streams", {
  workoutId: text("workout_id")
    .primaryKey()
    .references(() => workouts.id, { onDelete: "cascade" }),
  sampleCount: integer("sample_count").notNull().default(0),
  streamsJson: text("streams_json").notNull(),
});

// 6. Modèles de séances réutilisables
export const workoutTemplates = sqliteTable("workout_templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  sport: text("sport", {
    enum: ["run", "bike", "swim", "strength", "mobility", "other"],
  }).notNull(),
  description: text("description"),
  estimatedDurationSec: integer("estimated_duration_sec"),
  estimatedDistanceM: real("estimated_distance_m"),
  estimatedTss: real("estimated_tss"),
  structureJson: text("structure_json"),
  strengthSetsJson: text("strength_sets_json"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 7. Check-in quotidien récupération + poids + pas bruts
export const dailyWellness = sqliteTable("daily_wellness", {
  date: text("date").primaryKey(),
  sleepDurationMin: integer("sleep_duration_min"),
  sleepQuality: integer("sleep_quality"),
  restingHr: integer("resting_hr"),
  hrvMs: real("hrv_ms"),
  energy: integer("energy"),
  soreness: integer("soreness"),
  weightKg: real("weight_kg"),
  rawSteps: integer("raw_steps"),
  notes: text("notes"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 8. État quotidien nutritionnel (overrides DEJ du jour)
export const dailyNutrition = sqliteTable("daily_nutrition", {
  date: text("date").primaryKey(),
  tefModeOverride: text("tef_mode_override", {
    enum: ["fixed_point", "real_intake"],
  }),
  kcalOffsetOverride: integer("kcal_offset_override"),
  autoDeductStepsOverride: integer("auto_deduct_steps_override", {
    mode: "boolean",
  }),
  notes: text("notes"),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 9. Journal normalisé des apports alimentaires du jour
export const nutritionEntries = sqliteTable(
  "nutrition_entries",
  {
    id: text("id").primaryKey(),
    date: text("date")
      .notNull()
      .references(() => dailyNutrition.date, { onDelete: "cascade" }),
    loggedAt: text("logged_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    label: text("label").notNull(),
    entryType: text("entry_type", {
      enum: ["macros", "direct_kcal", "effort_carbs"],
    }).notNull(),
    source: text("source", {
      enum: ["manual", "favorite", "ai_photo", "ai_text"],
    })
      .notNull()
      .default("manual"),
    proteinG: real("protein_g").notNull().default(0),
    carbsMealG: real("carbs_meal_g").notNull().default(0),
    carbsEffortG: real("carbs_effort_g").notNull().default(0),
    fatG: real("fat_g").notNull().default(0),
    directKcal: real("direct_kcal").notNull().default(0),
    compositionNote: text("composition_note"),
  },
  (table) => [index("nutrition_entries_date_idx").on(table.date)]
);

// 10. Activités MET hors-calendrier (hors vélo)
export const dailyMetActivities = sqliteTable(
  "daily_met_activities",
  {
    id: text("id").primaryKey(),
    date: text("date")
      .notNull()
      .references(() => dailyNutrition.date, { onDelete: "cascade" }),
    compendiumCode: text("compendium_code"),
    label: text("label").notNull(),
    category: text("category").notNull(),
    met: real("met").notNull(),
    durationMin: integer("duration_min").notNull(),
    isAmbulatory: integer("is_ambulatory", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => [index("daily_met_activities_date_idx").on(table.date)]
);

// 11. Repas favoris réutilisables en 1 clic
export const nutritionFavorites = sqliteTable("nutrition_favorites", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  entryType: text("entry_type", {
    enum: ["macros", "direct_kcal", "effort_carbs"],
  }).notNull(),
  proteinG: real("protein_g").notNull().default(0),
  carbsMealG: real("carbs_meal_g").notNull().default(0),
  carbsEffortG: real("carbs_effort_g").notNull().default(0),
  fatG: real("fat_g").notNull().default(0),
  directKcal: real("direct_kcal").notNull().default(0),
  usageCount: integer("usage_count").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 12. Conversations Coach IA Gemini (V2.1)
export const coachConversations = sqliteTable("coach_conversations", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 13. Messages Coach IA Gemini (V2.1)
export const coachMessages = sqliteTable(
  "coach_messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => coachConversations.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["user", "assistant"] }).notNull(),
    content: text("content").notNull(),
    suggestedWorkoutJson: text("suggested_workout_json"),
    modelUsed: text("model_used"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("coach_messages_conv_idx").on(table.conversationId)]
);

// 14. Plans d'entraînement par blocs (V2.1)
export const trainingPlans = sqliteTable("training_plans", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  sport: text("sport", {
    enum: ["run", "bike", "swim", "strength", "mobility", "other"],
  }).notNull(),
  goalDate: text("goal_date").notNull(),
  distanceKm: real("distance_km"),
  elevationGainM: real("elevation_gain_m"),
  location: text("location"),
  status: text("status", { enum: ["standby", "validated", "archived"] })
    .notNull()
    .default("standby"),
  notes: text("notes"),
  metadataJson: text("metadata_json"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 15. Blocs d'un plan (Base, Spécifique, Affûtage...)
export const planBlocks = sqliteTable(
  "plan_blocks",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id")
      .notNull()
      .references(() => trainingPlans.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phase: text("phase", {
      enum: ["base", "build", "specific", "taper", "recovery"],
    }).notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    targetWeeklyTss: integer("target_weekly_tss").notNull().default(350),
    orderIndex: integer("order_index").notNull().default(0),
  },
  (table) => [index("plan_blocks_plan_idx").on(table.planId)]
);

// 16. Séances d'un plan (schéma unifié WorkoutStep[])
export const planWorkouts = sqliteTable(
  "plan_workouts",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id")
      .notNull()
      .references(() => trainingPlans.id, { onDelete: "cascade" }),
    blockId: text("block_id").references(() => planBlocks.id, {
      onDelete: "set null",
    }),
    date: text("date").notNull(),
    sport: text("sport", {
      enum: ["run", "bike", "swim", "strength", "mobility", "other"],
    }).notNull(),
    title: text("title").notNull(),
    notes: text("notes"),
    plannedDurationSec: integer("planned_duration_sec"),
    plannedDistanceM: real("planned_distance_m"),
    plannedTss: real("planned_tss"),
    structureJson: text("structure_json"),
    purposeCategory: text("purpose_category"),
    purposeExplanation: text("purpose_explanation"),
    isFlexible: integer("is_flexible", { mode: "boolean" }).notNull().default(true),
    pushedWorkoutId: text("pushed_workout_id"),
  },
  (table) => [index("plan_workouts_plan_date_idx").on(table.planId, table.date)]
);

// 18. Lot flexible de séances à réaliser sur une semaine (sans jour imposé)
export const weeklyTargets = sqliteTable(
  "weekly_targets",
  {
    id: text("id").primaryKey(),
    weekStart: text("week_start").notNull(), // Lundi YYYY-MM-DD
    planId: text("plan_id").references(() => trainingPlans.id, {
      onDelete: "set null",
    }),
    planWorkoutId: text("plan_workout_id"),
    sport: text("sport", {
      enum: ["run", "bike", "swim", "strength", "mobility", "other"],
    }).notNull(),
    title: text("title").notNull(),
    notes: text("notes"),
    plannedDurationSec: integer("planned_duration_sec"),
    plannedDistanceM: real("planned_distance_m"),
    plannedTss: real("planned_tss"),
    structureJson: text("structure_json"),
    status: text("status", { enum: ["pending", "completed", "skipped"] })
      .notNull()
      .default("pending"),
    matchedWorkoutId: text("matched_workout_id").references(() => workouts.id, {
      onDelete: "set null",
    }),
    dismissedWorkoutIdsJson: text("dismissed_workout_ids_json"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("weekly_targets_week_idx").on(table.weekStart)]
);

// 17. Plans de course GPX (V2.1)
export const racePlans = sqliteTable("race_plans", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  sport: text("sport", { enum: ["run", "bike"] }).notNull(),
  raceDate: text("race_date").notNull(),
  distanceM: real("distance_m").notNull(),
  elevationGainM: real("elevation_gain_m").notNull().default(0),
  elevationLossM: real("elevation_loss_m").notNull().default(0),
  targetTier: text("target_tier", {
    enum: ["comfort", "realistic", "ambitious"],
  })
    .notNull()
    .default("realistic"),
  targetTimeSec: integer("target_time_sec").notNull(),
  pacingStrategy: text("pacing_strategy", {
    enum: ["even_effort", "negative_split", "conservative_finish"],
  })
    .notNull()
    .default("even_effort"),
  carbsGPerHour: integer("carbs_g_per_hour").notNull().default(60),
  hydrationMlPerHour: integer("hydration_ml_per_hour").notNull().default(600),
  profilePointsJson: text("profile_points_json").notNull(),
  splitsJson: text("splits_json").notNull(),
  nutritionPlanJson: text("nutrition_plan_json").notNull(),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

// 19. Journal des douleurs et blessures (V2.2)
export const injuryLogs = sqliteTable(
  "injury_logs",
  {
    id: text("id").primaryKey(),
    date: text("date").notNull(),
    bodyPart: text("body_part", {
      enum: [
        "foot",
        "ankle",
        "achilles",
        "calf",
        "shin",
        "knee",
        "hamstring",
        "quad",
        "hip",
        "glute",
        "lower_back",
        "upper_body",
        "other",
      ],
    }).notNull(),
    side: text("side", { enum: ["left", "right", "bilateral", "center"] })
      .notNull()
      .default("bilateral"),
    severity: integer("severity").notNull(),
    status: text("status", { enum: ["active", "monitoring", "resolved"] })
      .notNull()
      .default("active"),
    notes: text("notes"),
    resolvedDate: text("resolved_date"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [index("injury_logs_status_date_idx").on(table.status, table.date)]
);

export type AthleteProfileRow = typeof athleteProfile.$inferSelect;
export type ThresholdHistoryRow = typeof thresholdHistory.$inferSelect;
export type OAuthTokenRow = typeof oauthTokens.$inferSelect;
export type WorkoutRow = typeof workouts.$inferSelect;
export type WorkoutStreamRow = typeof workoutStreams.$inferSelect;
export type WorkoutTemplateRow = typeof workoutTemplates.$inferSelect;
export type DailyWellnessRow = typeof dailyWellness.$inferSelect;
export type DailyNutritionRow = typeof dailyNutrition.$inferSelect;
export type NutritionEntryRow = typeof nutritionEntries.$inferSelect;
export type DailyMetActivityRow = typeof dailyMetActivities.$inferSelect;
export type NutritionFavoriteRow = typeof nutritionFavorites.$inferSelect;
export type CoachConversationRow = typeof coachConversations.$inferSelect;
export type CoachMessageRow = typeof coachMessages.$inferSelect;
export type TrainingPlanRow = typeof trainingPlans.$inferSelect;
export type PlanBlockRow = typeof planBlocks.$inferSelect;
export type PlanWorkoutRow = typeof planWorkouts.$inferSelect;
export type WeeklyTargetRow = typeof weeklyTargets.$inferSelect;
export type RacePlanRow = typeof racePlans.$inferSelect;
export type InjuryLogRow = typeof injuryLogs.$inferSelect;
