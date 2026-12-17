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
    <div className="flex items-center gap-1.5">
      <Button asChild variant="outline" size="icon" className="shrink-0">
        <Link href={`/nutrition?date=${addDays(weekDates[0], -7)}`} aria-label="Semaine précédente">
          <ChevronLeft className="h-4 w-4" />
        </Link>
      </Button>

      <div className="grid grid-cols-7 gap-1 flex-1">
        {weekDates.map((d) => {
          const { weekday, dayNum } = formatFrShortDay(d);
          const selected = d === selectedDate;
          const isToday = d === today;
          return (
            <Link
              key={d}
              href={`/nutrition?date=${d}`}
              className={cn(
                "flex flex-col items-center justify-center rounded-lg border py-1.5 text-xs transition-colors",
                selected
                  ? "border-primary bg-primary text-primary-foreground font-semibold"
                  : isToday
                    ? "border-primary/50 bg-primary/10 text-foreground"
                    : "border-border bg-card hover:bg-secondary"
              )}
            >
              <span className="text-[10px] uppercase opacity-80">{weekday}</span>
              <span className="text-sm leading-tight">{dayNum}</span>
            </Link>
          );
        })}
      </div>

      <Button asChild variant="outline" size="icon" className="shrink-0">
        <Link href={`/nutrition?date=${addDays(weekDates[0], 7)}`} aria-label="Semaine suivante">
          <ChevronRight className="h-4 w-4" />
        </Link>
      </Button>
    </div>
  );
}
