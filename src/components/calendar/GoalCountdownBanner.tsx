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
    <div className="ds-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-500/30 bg-gradient-to-r from-sky-500/14 via-card to-cyan-500/8 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/18 text-sky-400 shrink-0">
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
              ? "bg-gradient-to-r from-amber-400 to-orange-500 text-zinc-950 shadow-[0_0_12px_rgba(245,158,11,0.35)]"
              : "bg-gradient-to-r from-sky-400 to-cyan-500 text-zinc-950 shadow-[0_0_12px_rgba(56,189,248,0.35)]"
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
