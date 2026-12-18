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
    <div className="ds-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#c4b5fd]/25 bg-gradient-to-r from-[#c4b5fd]/10 via-card to-[#e3ca83]/8 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#c4b5fd]/15 text-[#6d5ca6] dark:text-[#c4b5fd] shrink-0">
          <Flag className="h-3.5 w-3.5" />
        </div>
        <span className="font-bold tracking-tight">{goalName}</span>
        {goalSport && <Badge variant="secondary">{SPORT_LABELS[goalSport]}</Badge>}
        <span className="text-xs text-muted-foreground">
          {formatFrDateLabel(goalDate)}
        </span>
      </div>
      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold tabular-nums tracking-wide ${
            daysLeft <= 14 && daysLeft >= 0
              ? "bg-[#e3ca83] text-[#14121b]"
              : "bg-gradient-to-r from-[#c4b5fd] to-[#e3ca83] text-[#14121b]"
          }`}
        >
          {label}
        </span>
        <Link
          href="/settings?tab=profile"
          className="text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
        >
          Modifier
        </Link>
      </div>
    </div>
  );
}
