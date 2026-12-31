import { getCalendarMonthData, getCalendarWeekData } from "@/db/queries/calendar";
import { computeDejForDateRange } from "@/db/queries/nutrition";
import { getWeekDates, todayIso } from "@/lib/date";
import { CalendarBoard } from "@/components/calendar/CalendarBoard";
import { CalendarMonthGrid } from "@/components/calendar/CalendarMonthGrid";

export const dynamic = "force-dynamic";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; view?: string; month?: string }>;
}) {
  const params = await searchParams;

  if (params.view === "month") {
    const monthData = await getCalendarMonthData(params.month);
    return (
      <div className="space-y-4">
        <CalendarMonthGrid
          month={monthData.month}
          today={monthData.today}
          workouts={monthData.workouts}
          wellnessDates={monthData.wellnessDates}
          templates={monthData.templates}
        />
      </div>
    );
  }

  const today = todayIso();
  const anchor = params.week && /^\d{4}-\d{2}-\d{2}$/.test(params.week) ? params.week : today;
  const weekDates = getWeekDates(anchor);

  const [data, dejRange] = await Promise.all([
    getCalendarWeekData(params.week),
    computeDejForDateRange(weekDates[0], weekDates[6]),
  ]);

  const dejByDate: Record<string, number> = {};
  for (const d of dejRange.days) {
    dejByDate[d.date] = d.dejKcal;
  }

  return (
    <div className="space-y-4">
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
