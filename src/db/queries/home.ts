import { and, asc, desc, eq, gte, lte, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  dailyWellness,
  injuryLogs,
  workouts,
  workoutStreams,
  workoutTemplates,
  type DailyWellnessRow,
  type InjuryLogRow,
  type WorkoutRow,
  type WorkoutTemplateRow,
} from "@/db/schema";
import { getWeekDates, todayIso } from "@/lib/date";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";
import { computeDejForDateRange } from "./nutrition";
import { getOrCreateProfile } from "./settings";

export interface HomePageData {
  today: string;
  weekDates: string[];
  profile: Awaited<ReturnType<typeof getOrCreateProfile>>;
  todayWellness: DailyWellnessRow | null;
  weekWorkouts: WorkoutRow[];
  todayWorkouts: WorkoutRow[];
  todayDejKcal: number | null;
  todayIntakeKcal: number;
  lastActivity: WorkoutRow | null;
  lastActivitySparkline: { points: number[]; metric: "hr" | "elev" | "pace" } | null;
  templates: WorkoutTemplateRow[];
  activeInjuries: InjuryLogRow[];
}

function extractSparkline(
  streamsJson: string | null | undefined
): HomePageData["lastActivitySparkline"] {
  if (!streamsJson) return null;
  try {
    const parsed = JSON.parse(streamsJson) as WorkoutStreamsData;
    const pickSeries = (
      arr: (number | null)[] | undefined,
      metric: "hr" | "elev" | "pace"
    ) => {
      if (!arr || arr.length < 4) return null;
      const valid = arr.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
      if (valid.length < 4) return null;
      const targetLen = 36;
      const step = Math.max(1, Math.floor(valid.length / targetLen));
      const sampled: number[] = [];
      for (let i = 0; i < valid.length; i += step) {
        sampled.push(valid[i]);
      }
      return sampled.length >= 4 ? { points: sampled, metric } : null;
    };

    return (
      pickSeries(parsed.elev, "elev") ??
      pickSeries(parsed.hr, "hr") ??
      pickSeries(parsed.pace, "pace")
    );
  } catch {
    return null;
  }
}

export async function getHomePageData(): Promise<HomePageData> {
  const today = todayIso();
  const weekDates = getWeekDates(today);
  const monday = weekDates[0];
  const sunday = weekDates[6];

  const [profile, todayWellnessRow, weekWorkouts, dejRange, lastCompleted, templates, activeInjuries] =
    await Promise.all([
      getOrCreateProfile(),
      db.select().from(dailyWellness).where(eq(dailyWellness.date, today)).get(),
      db
        .select()
        .from(workouts)
        .where(and(gte(workouts.date, monday), lte(workouts.date, sunday)))
        .orderBy(asc(workouts.date), asc(workouts.createdAt))
        .all(),
      computeDejForDateRange(today, today),
      db
        .select()
        .from(workouts)
        .where(and(eq(workouts.status, "completed"), lte(workouts.date, today)))
        .orderBy(desc(workouts.date), desc(workouts.startedAt), desc(workouts.updatedAt))
        .limit(1)
        .get(),
      db
        .select()
        .from(workoutTemplates)
        .orderBy(desc(workoutTemplates.updatedAt))
        .all(),
      db
        .select()
        .from(injuryLogs)
        .where(ne(injuryLogs.status, "resolved"))
        .orderBy(desc(injuryLogs.date), desc(injuryLogs.createdAt))
        .all(),
    ]);

  let lastActivitySparkline: HomePageData["lastActivitySparkline"] = null;
  if (lastCompleted) {
    const streamRow = await db
      .select({ streamsJson: workoutStreams.streamsJson })
      .from(workoutStreams)
      .where(eq(workoutStreams.workoutId, lastCompleted.id))
      .get();
    lastActivitySparkline = extractSparkline(streamRow?.streamsJson);
  }

  const todayDejObj = dejRange.byDate[today];
  const todayWorkouts = weekWorkouts.filter((w) => w.date === today);

  return {
    today,
    weekDates,
    profile,
    todayWellness: todayWellnessRow ?? null,
    weekWorkouts,
    todayWorkouts,
    todayDejKcal: todayDejObj?.dejKcal ?? null,
    todayIntakeKcal: todayDejObj?.intake.totalKcal ?? 0,
    lastActivity: lastCompleted ?? null,
    lastActivitySparkline,
    templates,
    activeInjuries,
  };
}
