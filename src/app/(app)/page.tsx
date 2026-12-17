import { getCalendarWeekData } from "@/db/queries/calendar";
import { computeDejForDateRange } from "@/db/queries/nutrition";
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
  const data = await getCalendarWeekData(params.week);
  const dejRange = await computeDejForDateRange(data.weekDates[0], data.weekDates[6]);

  const dejByDate: Record<string, number> = {};
  for (const d of dejRange.days) {
    dejByDate[d.date] = d.dejKcal;
  }

  const todayDejObj =
    dejRange.byDate[data.today] ??
    (await computeDejForDateRange(data.today, data.today)).byDate[data.today];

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
        templates={data.templates}
        dejByDate={dejByDate}
      />
    </div>
  );
}
