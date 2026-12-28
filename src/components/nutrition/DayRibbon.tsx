"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatFrShortDay } from "@/lib/date";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function DayRibbon({
  weekDates,
  selectedDate,
  today,
}: {
  weekDates: string[];
  selectedDate: string;
  today: string;
}) {
  const router = useRouter();
  const swipeStart = React.useRef<{ x: number; y: number } | null>(null);

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    swipeStart.current = { x: t.clientX, y: t.clientY };
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (!swipeStart.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipeStart.current.x;
    const dy = Math.abs(t.clientY - swipeStart.current.y);
    swipeStart.current = null;
    if (Math.abs(dx) < 50 || dy > 45) return;
    router.push(`/nutrition?date=${addDays(selectedDate, dx < 0 ? 1 : -1)}`);
  }

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="flex items-center gap-1 sm:gap-1.5 w-full min-w-0"
    >
      <Button asChild variant="outline" size="icon" className="h-9 w-8 shrink-0">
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
                "tactile relative flex flex-col items-center justify-center rounded-xl border py-1.5 px-0.5 min-w-0 text-xs",
                selected
                  ? "border-[#c4b5fd]/60 text-primary-foreground font-bold"
                  : isToday
                    ? "border-[#ebe0a8]/60 bg-card text-foreground font-semibold"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              )}
            >
              {selected && (
                <motion.span
                  layoutId="nutri-day-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-primary"
                />
              )}
              <span className="relative text-[9px] sm:text-[10px] uppercase opacity-80 truncate max-w-full">
                {weekday.replace(/\.$/, "")}
              </span>
              <span className="relative text-xs sm:text-sm leading-tight tabular-nums">{dayNum}</span>
            </Link>
          );
        })}
      </div>

      <Button asChild variant="outline" size="icon" className="h-9 w-8 shrink-0">
        <Link href={`/nutrition?date=${addDays(weekDates[0], 7)}`} aria-label="Semaine suivante">
          <ChevronRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
