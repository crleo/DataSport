import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  dailyMetActivities,
  dailyNutrition,
  dailyWellness,
  nutritionEntries,
  nutritionFavorites,
  workouts,
  type DailyMetActivityRow,
  type DailyNutritionRow,
  type DailyWellnessRow,
  type NutritionEntryRow,
  type NutritionFavoriteRow,
  type WorkoutRow,
} from "@/db/schema";
import { addDays, getWeekDates, listDateRange, todayIso } from "@/lib/date";
import { computeDailyDej, type DailyDejResult } from "@/lib/nutrition/dej-engine";
import { computePeriWorkoutProtocol, type PeriWorkoutPlan } from "@/lib/nutrition/peri-workout";
import { computeRedsRadar, type RedsRadarReport } from "@/lib/nutrition/reds-radar";
import { getOrCreateProfile } from "./settings";

/** Resolves the last known weight <= date from wellness rows, falling back to profile.weightKg. */
function resolveWeightAtDate(
  date: string,
  wellnessSortedAsc: DailyWellnessRow[],
  fallbackKg: number
): number {
  let last = fallbackKg;
  for (const w of wellnessSortedAsc) {
    if (w.date > date) break;
    if (w.weightKg != null && w.weightKg > 0) last = w.weightKg;
  }
  return last;
}

/** Computes DEJ for an arbitrary list of dates (used by Calendar badges & Nutrition). */
export async function computeDejForDateRange(
  fromIso: string,
  toIso: string
): Promise<{
  days: DailyDejResult[];
  byDate: Record<string, DailyDejResult>;
  entriesByDate: Record<string, NutritionEntryRow[]>;
  metByDate: Record<string, DailyMetActivityRow[]>;
  workoutsByDate: Record<string, WorkoutRow[]>;
  wellnessByDate: Record<string, DailyWellnessRow>;
  nutritionRowByDate: Record<string, DailyNutritionRow>;
  profile: Awaited<ReturnType<typeof getOrCreateProfile>>;
}> {
  const [
    profile,
    rangeWorkouts,
    rangeEntries,
    rangeMet,
    rangeNutrition,
    allWellnessUpToEnd,
  ] = await Promise.all([
    getOrCreateProfile(),
    db
      .select()
      .from(workouts)
      .where(and(gte(workouts.date, fromIso), lte(workouts.date, toIso)))
      .all(),
    db
      .select()
      .from(nutritionEntries)
      .where(and(gte(nutritionEntries.date, fromIso), lte(nutritionEntries.date, toIso)))
      .orderBy(asc(nutritionEntries.loggedAt))
      .all(),
    db
      .select()
      .from(dailyMetActivities)
      .where(and(gte(dailyMetActivities.date, fromIso), lte(dailyMetActivities.date, toIso)))
      .all(),
    db
      .select()
      .from(dailyNutrition)
      .where(and(gte(dailyNutrition.date, fromIso), lte(dailyNutrition.date, toIso)))
      .all(),
    db
      .select()
      .from(dailyWellness)
      .where(lte(dailyWellness.date, toIso))
      .orderBy(asc(dailyWellness.date))
      .all(),
  ]);

  const workoutsByDate: Record<string, WorkoutRow[]> = {};
  for (const w of rangeWorkouts) {
    (workoutsByDate[w.date] ??= []).push(w);
  }
  const entriesByDate: Record<string, NutritionEntryRow[]> = {};
  for (const e of rangeEntries) {
    (entriesByDate[e.date] ??= []).push(e);
  }
  const metByDate: Record<string, DailyMetActivityRow[]> = {};
  for (const m of rangeMet) {
    (metByDate[m.date] ??= []).push(m);
  }
  const nutritionRowByDate: Record<string, DailyNutritionRow> = {};
  for (const n of rangeNutrition) {
    nutritionRowByDate[n.date] = n;
  }
  const wellnessByDate: Record<string, DailyWellnessRow> = {};
  for (const w of allWellnessUpToEnd) {
    if (w.date >= fromIso) wellnessByDate[w.date] = w;
  }

  const dates = listDateRange(fromIso, toIso);
  const days: DailyDejResult[] = [];
  const byDate: Record<string, DailyDejResult> = {};

  for (const date of dates) {
    const weightKg = resolveWeightAtDate(date, allWellnessUpToEnd, profile.weightKg);
    const wellness = wellnessByDate[date];
    const nRow = nutritionRowByDate[date];
    const dayDej = computeDailyDej({
      date,
      profile,
      weightKg,
      rawSteps: wellness?.rawSteps ?? 0,
      workouts: workoutsByDate[date] ?? [],
      metActivities: metByDate[date] ?? [],
      entries: entriesByDate[date] ?? [],
      overrides: nRow
        ? {
            tefMode: nRow.tefModeOverride,
            kcalOffset: nRow.kcalOffsetOverride,
            autoDeductSportSteps: nRow.autoDeductStepsOverride,
          }
        : undefined,
    });
    days.push(dayDej);
    byDate[date] = dayDej;
  }

  return {
    days,
    byDate,
    entriesByDate,
    metByDate,
    workoutsByDate,
    wellnessByDate,
    nutritionRowByDate,
    profile,
  };
}

export interface NutritionPageData {
  today: string;
  selectedDate: string;
  weekDates: string[];
  dayDej: DailyDejResult;
  dayEntries: NutritionEntryRow[];
  dayMetActivities: DailyMetActivityRow[];
  dayNutritionRow: DailyNutritionRow | null;
  periWorkout: PeriWorkoutPlan;
  weekElapsedDays: DailyDejResult[]; // strictly <= today
  trend28d: DailyDejResult[]; // strictly <= today
  redsRadar: RedsRadarReport;
  favorites: NutritionFavoriteRow[];
  profile: Awaited<ReturnType<typeof getOrCreateProfile>>;
}

export async function getNutritionPageData(
  dateParam?: string
): Promise<NutritionPageData> {
  const today = todayIso();
  const selectedDate =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;
  const weekDates = getWeekDates(selectedDate);

  const rangeStart =
    addDays(today, -27) < weekDates[0] ? addDays(today, -27) : weekDates[0];
  const rangeEnd = weekDates[6] > today ? weekDates[6] : today;

  const [bundle, favorites, recentWellness] = await Promise.all([
    computeDejForDateRange(rangeStart, rangeEnd),
    db
      .select()
      .from(nutritionFavorites)
      .orderBy(desc(nutritionFavorites.usageCount), asc(nutritionFavorites.name))
      .all(),
    db
      .select()
      .from(dailyWellness)
      .where(and(gte(dailyWellness.date, addDays(today, -14)), lte(dailyWellness.date, today)))
      .orderBy(asc(dailyWellness.date))
      .all(),
  ]);

  const dayDej = bundle.byDate[selectedDate];
  const periWorkout = computePeriWorkoutProtocol(
    bundle.workoutsByDate[selectedDate] ?? [],
    dayDej.weightKg
  );

  // Strictly elapsed days (<= today) for weekly summary and 28d trends
  const weekElapsedDays = weekDates
    .filter((d) => d <= today)
    .map((d) => bundle.byDate[d])
    .filter(Boolean);

  const start28 = addDays(today, -27);
  const trend28d = listDateRange(start28, today)
    .map((d) => bundle.byDate[d])
    .filter(Boolean);

  const redsRadar = computeRedsRadar({
    profile: bundle.profile,
    elapsedDaysDej: trend28d,
    recentWellness,
    tsb: null,
    acwr: null,
  });

  return {
    today,
    selectedDate,
    weekDates,
    dayDej,
    dayEntries: bundle.entriesByDate[selectedDate] ?? [],
    dayMetActivities: bundle.metByDate[selectedDate] ?? [],
    dayNutritionRow: bundle.nutritionRowByDate[selectedDate] ?? null,
    periWorkout,
    weekElapsedDays,
    trend28d,
    redsRadar,
    favorites,
    profile: bundle.profile,
  };
}
