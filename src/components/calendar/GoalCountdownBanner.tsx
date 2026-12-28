import Link from "next/link";
import { Flag } from "lucide-react";
import { diffDays, formatFrDateLabel } from "@/lib/date";
import { SPORT_LABELS, type SportType } from "@/lib/schemas/settings";
import { Badge } from "@/components/ui/badge";

export function GoalCountdownBanner({
  goalName,
  goalDate,
  goalSport,
  today,
}: {
  goalName: string | null;
  goalDate: string | null;
  goalSport: SportType | null;
  today: string;
}) {
  if (!goalName || !goalDate) return null;
  const daysLeft = diffDays(today, goalDate);
  const label =
    daysLeft > 0 ? `J-${daysLeft}` : daysLeft === 0 ? "JOUR J" : `J+${Math.abs(daysLeft)}`;

  return (
    <div className="matte-card flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#c4b5fd]/25 px-4 py-2.5 text-sm">
      <div className="flex items-center gap-2.5 min-w-0">
        <Flag className="h-4 w-4 text-[#7f6eb8] dark:text-[#c4b5fd] shrink-0" />
        <span className="font-bold truncate">{goalName}</span>
        {goalSport && <Badge variant="secondary">{SPORT_LABELS[goalSport]}</Badge>}
        <span className="text-xs text-muted-foreground hidden sm:inline">
          {formatFrDateLabel(goalDate)}
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <Badge variant={daysLeft <= 14 && daysLeft >= 0 ? "warning" : "default"}>
          {label}
        </Badge>
        <Link
          href="/profile"
          className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
        >
          Modifier
        </Link>
      </div>
    </div>
  );
}
