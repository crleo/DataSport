import { getCalendarWeekData } from "@/db/queries/calendar";
import { computeDejForDateRange } from "@/db/queries/nutrition";
import { getWeekDates, todayIso } from "@/lib/date";
import { GoalCountdownBanner } from "@/components/calendar/GoalCountdownBanner";
import { WhoopDailyRings } from "@/components/calendar/WhoopDailyRings";
import { WellnessCard } from "@/components/calendar/WellnessCard";
import { CalendarBoard } from "@/components/calendar/CalendarBoard";

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const params = await searchParams;
  const today = todayIso();
  const anchor = params.week && /^\d{4}-\d{2}-\d{2}$/.test(params.week) ? params.week : today;
  const weekDates = getWeekDates(anchor);
  const includesToday = today >= weekDates[0] && today <= weekDates[6];

  const [data, dejRange, todayDejRange] = await Promise.all([
    getCalendarWeekData(params.week),
    computeDejForDateRange(weekDates[0], weekDates[6]),
    includesToday ? Promise.resolve(null) : computeDejForDateRange(today, today),
  ]);

  const dejByDate: Record<string, number> = {};
  for (const d of dejRange.days) {
    dejByDate[d.date] = d.dejKcal;
  }

  const todayDejObj = dejRange.byDate[data.today] ?? todayDejRange?.byDate[data.today];

  return (
    <div className="space-y-4">
      <GoalCountdownBanner
        goalName={data.profile.goalName}
        goalDate={data.profile.goalDate}
        goalSport={data.profile.goalSport}
        today={data.today}
      />
      <WhoopDailyRings
        todayWellness={data.todayWellness}
        weekWorkouts={data.workouts}
        todayDej={todayDejObj?.dejKcal ?? null}
        todayIntake={todayDejObj?.intake.totalKcal ?? 0}
        today={data.today}
      />
      <WellnessCard date={data.today} initial={data.todayWellness} />
      <CalendarBoard
        weekDates={data.weekDates}
        today={data.today}
        workouts={data.workouts}
        weeklyTargets={data.weeklyTargets}
        templates={data.templates}
        dejByDate={dejByDate}
      />
    </div>
  );
}
