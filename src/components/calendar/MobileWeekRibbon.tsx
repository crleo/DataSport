"use client";

import type { WorkoutRow } from "@/db/schema";
import { formatFrShortDay } from "@/lib/date";
import { cn } from "@/lib/utils";
import { SPORT_ACCENT } from "./sport-styles";

export function MobileWeekRibbon({
  weekDates,
  today,
  selectedDay,
  mode,
  byDate,
  onSelectDay,
  onChangeMode,
}: {
  weekDates: string[];
  today: string;
  selectedDay: string;
  mode: "day" | "week";
  byDate: Record<string, WorkoutRow[]>;
  onSelectDay: (date: string) => void;
  onChangeMode: (mode: "day" | "week") => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">Semaine</span>
        <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onChangeMode("day")}
            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
              mode === "day" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
            }`}
          >
            Jour
          </button>
          <button
            type="button"
            onClick={() => onChangeMode("week")}
            className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
              mode === "week" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
            }`}
          >
            Semaine (7j)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekDates.map((d) => {
          const { weekday, dayNum } = formatFrShortDay(d);
          const selected = d === selectedDay;
          const isToday = d === today;
          const dayList = byDate[d] ?? [];
          return (
            <button
              key={d}
              type="button"
              onClick={() => {
                onSelectDay(d);
                onChangeMode("day");
              }}
              className={cn(
                "flex flex-col items-center justify-center rounded-xl border py-1.5 px-0.5 min-w-0 cursor-pointer transition-colors",
                selected && mode === "day"
                  ? "border-[#c4b5fd]/50 bg-[#c4b5fd]/16 text-foreground font-semibold"
                  : isToday
                    ? "border-[#e2cc8c]/45 bg-card text-foreground"
                    : "border-border bg-card text-muted-foreground"
              )}
            >
              <span className="text-[9px] uppercase leading-none">
                {weekday.replace(/\.$/, "")}
              </span>
              <span className="text-xs tabular-nums mt-0.5 leading-tight">{dayNum}</span>
              <div className="flex items-center justify-center gap-0.5 h-2 mt-0.5">
                {dayList.slice(0, 3).map((w) => (
                  <span
                    key={w.id}
                    className={`h-1.5 w-1.5 rounded-full ${SPORT_ACCENT[w.sport].dot}`}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
