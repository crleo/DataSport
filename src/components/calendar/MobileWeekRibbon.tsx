"use client";

import { motion } from "framer-motion";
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
        <span className="text-[11px] font-semibold text-muted-foreground">
          Glisse gauche/droite pour changer de jour
        </span>
        <div className="inline-flex rounded-xl bg-secondary p-0.5 text-xs">
          {(["day", "week"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeMode(m)}
              className={cn(
                "relative px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors",
                mode === m ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {mode === m && (
                <motion.span
                  layoutId="cal-mode-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-card shadow-xs"
                />
              )}
              <span className="relative">{m === "day" ? "Jour" : "Semaine"}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekDates.map((d) => {
          const { weekday, dayNum } = formatFrShortDay(d);
          const selected = d === selectedDay && mode === "day";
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
                "tactile relative flex flex-col items-center justify-center rounded-xl border py-1.5 px-0.5 min-w-0 cursor-pointer",
                selected
                  ? "border-[#c4b5fd]/55 text-foreground font-bold"
                  : isToday
                    ? "border-[#ebe0a8]/55 bg-card text-foreground"
                    : "border-border bg-card text-muted-foreground"
              )}
            >
              {selected && (
                <motion.span
                  layoutId="cal-day-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[#c4b5fd]/18"
                />
              )}
              <span className="relative text-[9px] uppercase leading-none">
                {weekday.replace(/\.$/, "")}
              </span>
              <span className="relative text-xs tabular-nums mt-0.5 leading-tight">{dayNum}</span>
              <div className="relative flex items-center justify-center gap-0.5 h-2 mt-0.5">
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
