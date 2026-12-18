"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatFrShortDay } from "@/lib/date";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SPRING_SNAPPY } from "@/components/ui/motion-primitives";

export function DayRibbon({
  weekDates,
  selectedDate,
  today,
}: {
  weekDates: string[];
  selectedDate: string;
  today: string;
}) {
  return (
    <div className="flex items-center gap-1 sm:gap-1.5 w-full min-w-0">
      <Button asChild variant="outline" size="icon" className="h-9 w-9 shrink-0">
        <Link href={`/nutrition?date=${addDays(weekDates[0], -7)}`} aria-label="Semaine précédente">
          <ChevronLeft className="h-4 w-4" />
        </Link>
      </Button>

      <div className="grid grid-cols-7 gap-1 flex-1 min-w-0">
        {weekDates.map((d) => {
          const { weekday, dayNum } = formatFrShortDay(d);
          const selected = d === selectedDate;
          const isToday = d === today;
          return (
            <Link
              key={d}
              href={`/nutrition?date=${d}`}
              prefetch
              className={cn(
                "relative flex flex-col items-center justify-center rounded-xl border py-2 px-0.5 min-w-0 text-xs transition-colors active:scale-95",
                selected
                  ? "border-sky-400/60 text-white font-bold"
                  : isToday
                    ? "border-sky-500/40 bg-sky-500/10 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/70"
              )}
            >
              {selected && (
                <motion.span
                  layoutId="nutrition-day-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-xl bg-gradient-to-b from-sky-400 to-sky-600 shadow-[0_2px_12px_rgba(14,165,233,0.35)]"
                />
              )}
              <span className="relative z-10 text-[9px] sm:text-[10px] uppercase opacity-85 truncate max-w-full">
                {weekday.replace(/\.$/, "")}
              </span>
              <span className="relative z-10 text-xs sm:text-sm leading-tight tabular-nums mt-0.5">
                {dayNum}
              </span>
            </Link>
          );
        })}
      </div>

      <Button asChild variant="outline" size="icon" className="h-9 w-9 shrink-0">
        <Link href={`/nutrition?date=${addDays(weekDates[0], 7)}`} aria-label="Semaine suivante">
          <ChevronRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
