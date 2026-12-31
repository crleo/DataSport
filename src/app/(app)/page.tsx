import { getHomePageData } from "@/db/queries/home";
import { formatFrDateLabel } from "@/lib/date";
import { GoalCountdownBanner } from "@/components/calendar/GoalCountdownBanner";
import { HomeDashboardClient } from "@/components/home/HomeDashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getHomePageData();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#7f6eb8] dark:text-[#c4b5fd]">
            Aujourd&apos;hui
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight capitalize">
            {formatFrDateLabel(data.today)}
          </h1>
        </div>
      </div>

      <GoalCountdownBanner
        goalName={data.profile.goalName}
        goalDate={data.profile.goalDate}
        goalSport={data.profile.goalSport}
        today={data.today}
      />

      <HomeDashboardClient
        today={data.today}
        mondayLabel={formatFrDateLabel(data.weekDates[0])}
        todayWellness={data.todayWellness}
        weekWorkouts={data.weekWorkouts}
        todayWorkouts={data.todayWorkouts}
        todayDejKcal={data.todayDejKcal}
        todayIntakeKcal={data.todayIntakeKcal}
        lastActivity={data.lastActivity}
        lastActivitySparkline={data.lastActivitySparkline}
        templates={data.templates}
        activeInjuries={data.activeInjuries}
      />
    </div>
  );
}
