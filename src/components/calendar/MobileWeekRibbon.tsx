"use client";

import { motion } from "motion/react";
import type { WorkoutRow } from "@/db/schema";
import { formatFrShortDay } from "@/lib/date";
import { cn } from "@/lib/utils";
import { SPRING_SNAPPY } from "@/components/ui/motion-primitives";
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
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Semaine
        </span>
        <div className="relative inline-flex rounded-xl border border-border/70 bg-secondary/75 p-0.5 text-xs">
          {(
            [
              ["day", "Jour"],
              ["week", "Semaine (7j)"],
            ] as const
          ).map(([val, label]) => {
            const active = mode === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => onChangeMode(val)}
                className={cn(
                  "relative px-3 py-1 rounded-lg font-semibold cursor-pointer transition-colors",
                  active ? "text-sky-600 dark:text-sky-300" : "text-muted-foreground"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-week-mode"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-lg bg-card shadow-xs"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weekDates.map((d) => {
          const { weekday, dayNum } = formatFrShortDay(d);
          const selected = d === selectedDay && mode === "day";
          const isToday = d === today;
          const dayList = byDate[d] ?? [];
          return (
            <motion.button
              key={d}
              type="button"
              whileTap={{ scale: 0.93 }}
              onClick={() => {
                onSelectDay(d);
                onChangeMode("day");
              }}
              className={cn(
                "relative flex flex-col items-center justify-center rounded-xl border py-1.5 px-0.5 min-w-0 cursor-pointer transition-colors",
                selected
                  ? "border-sky-500/40 text-foreground font-bold"
                  : isToday
                    ? "border-sky-500/35 bg-card text-foreground"
                    : "border-border bg-card text-muted-foreground"
              )}
            >
              {selected && (
                <motion.span
                  layoutId="mobile-week-day-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl bg-sky-500/18 border border-sky-400/50 shadow-[0_0_12px_rgba(14,165,233,0.2)]"
                />
              )}
              <span className="relative z-10 text-[9px] uppercase leading-none">
                {weekday.replace(/\.$/, "")}
              </span>
              <span className="relative z-10 text-xs tabular-nums mt-0.5 leading-tight">
                {dayNum}
              </span>
              <div className="relative z-10 flex items-center justify-center gap-0.5 h-2 mt-0.5">
                {dayList.slice(0, 3).map((w) => (
                  <span
                    key={w.id}
                    className={`h-1.5 w-1.5 rounded-full ${SPORT_ACCENT[w.sport].dot}`}
                  />
                ))}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
