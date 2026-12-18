import Link from "next/link";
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
  return (
    <div className="flex items-center gap-1 sm:gap-1.5 w-full min-w-0">
      <Button asChild variant="outline" size="icon" className="h-8 w-8 shrink-0">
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
              className={cn(
                "flex flex-col items-center justify-center rounded-lg border py-1.5 px-0.5 min-w-0 text-xs transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground font-semibold"
                  : isToday
                    ? "border-primary/50 bg-primary/10 text-foreground"
                    : "border-border bg-card hover:bg-secondary"
              )}
            >
              <span className="text-[9px] sm:text-[10px] uppercase opacity-80 truncate max-w-full">
                {weekday.replace(/\.$/, "")}
              </span>
              <span className="text-xs sm:text-sm leading-tight tabular-nums">{dayNum}</span>
            </Link>
          );
        })}
      </div>

      <Button asChild variant="outline" size="icon" className="h-8 w-8 shrink-0">
        <Link href={`/nutrition?date=${addDays(weekDates[0], 7)}`} aria-label="Semaine suivante">
          <ChevronRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
