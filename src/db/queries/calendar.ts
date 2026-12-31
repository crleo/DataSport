import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import {
  dailyWellness,
  weeklyTargets,
  workouts,
  workoutTemplates,
  type DailyWellnessRow,
  type WeeklyTargetRow,
  type WorkoutRow,
  type WorkoutTemplateRow,
} from "@/db/schema";
import { getMonthGrid, getWeekDates, todayIso, type MonthGridInfo } from "@/lib/date";
import { getOrCreateProfile } from "./settings";

export interface CalendarWeekData {
  weekDates: string[];
  today: string;
  workouts: WorkoutRow[];
  weeklyTargets: WeeklyTargetRow[];
  wellnessByDate: Record<string, DailyWellnessRow>;
  todayWellness: DailyWellnessRow | null;
  templates: WorkoutTemplateRow[];
  profile: Awaited<ReturnType<typeof getOrCreateProfile>>;
}

export async function getCalendarWeekData(weekParam?: string): Promise<CalendarWeekData> {
  const today = todayIso();
  const anchor = weekParam && /^\d{4}-\d{2}-\d{2}$/.test(weekParam) ? weekParam : today;
  const weekDates = getWeekDates(anchor);
  const startDate = weekDates[0];
  const endDate = weekDates[6];

  const [profile, weekWorkouts, weekTargets, weekWellness, todayWellnessRow, templates] =
    await Promise.all([
      getOrCreateProfile(),
      db
        .select()
        .from(workouts)
        .where(and(gte(workouts.date, startDate), lte(workouts.date, endDate)))
        .orderBy(asc(workouts.date), asc(workouts.createdAt))
        .all(),
      db
        .select()
        .from(weeklyTargets)
        .where(eq(weeklyTargets.weekStart, startDate))
        .orderBy(asc(weeklyTargets.createdAt))
        .all(),
      db
        .select()
        .from(dailyWellness)
        .where(
          and(gte(dailyWellness.date, startDate), lte(dailyWellness.date, endDate))
        )
        .all(),
      db
        .select()
        .from(dailyWellness)
        .where(eq(dailyWellness.date, today))
        .get(),
      db
        .select()
        .from(workoutTemplates)
        .orderBy(desc(workoutTemplates.updatedAt))
        .all(),
    ]);

  const wellnessByDate: Record<string, DailyWellnessRow> = {};
  for (const row of weekWellness) {
    wellnessByDate[row.date] = row;
  }

  return {
    weekDates,
    today,
    workouts: weekWorkouts,
    weeklyTargets: weekTargets,
    wellnessByDate,
    todayWellness: todayWellnessRow ?? null,
    templates,
    profile,
  };
}

export interface CalendarMonthData {
  month: MonthGridInfo;
  today: string;
  workouts: WorkoutRow[];
  wellnessDates: string[];
  templates: WorkoutTemplateRow[];
}

export async function getCalendarMonthData(monthParam?: string): Promise<CalendarMonthData> {
  const today = todayIso();
  const month = getMonthGrid(monthParam);

  const [monthWorkouts, monthWellness, templates] = await Promise.all([
    db
      .select()
      .from(workouts)
      .where(and(gte(workouts.date, month.startDate), lte(workouts.date, month.endDate)))
      .orderBy(asc(workouts.date), asc(workouts.createdAt))
      .all(),
    db
      .select({ date: dailyWellness.date })
      .from(dailyWellness)
      .where(
        and(
          gte(dailyWellness.date, month.startDate),
          lte(dailyWellness.date, month.endDate)
        )
      )
      .all(),
    db
      .select()
      .from(workoutTemplates)
      .orderBy(desc(workoutTemplates.updatedAt))
      .all(),
  ]);

  return {
    month,
    today,
    workouts: monthWorkouts,
    wellnessDates: monthWellness.map((r) => r.date),
    templates,
  };
}
