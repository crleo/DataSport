"use client";

import type { RecoveryOverviewStats } from "@/lib/physiology/recovery";
import { Card, CardContent } from "@/components/ui/card";

function deltaText(cur: number | null, base: number | null, unit: string, invert = false) {
  if (cur == null || base == null) return "Baseline 28j —";
  const d = Math.round((cur - base) * 10) / 10;
  const sign = d > 0 ? "+" : "";
  const good = invert ? d <= 0 : d >= 0;
  return (
    <span className={good ? "text-[#2e7d5f] dark:text-[#80c4a8]" : "text-[#df8492]"}>
      {sign}
      {d}
      {unit} vs 28j ({base}
      {unit})
    </span>
  );
}

export function RecoveryOverviewCard({ stats }: { stats: RecoveryOverviewStats }) {
  return (
    <Card className="matte-hero">
      <CardContent className="p-3.5 sm:p-5 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl bg-secondary/45 p-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            HRV (7j)
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5 text-[#6d5ca6] dark:text-[#c4b5fd]">
            {stats.hrv7d != null ? `${stats.hrv7d} ms` : "—"}
          </p>
          <p className="text-[10.5px] text-muted-foreground mt-1">
            {deltaText(stats.hrv7d, stats.hrv28d, " ms")}
          </p>
        </div>

        <div className="rounded-xl bg-secondary/45 p-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            FC repos (7j)
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5 text-[#a84252] dark:text-[#df8492]">
            {stats.rhr7d != null ? `${stats.rhr7d} bpm` : "—"}
          </p>
          <p className="text-[10.5px] text-muted-foreground mt-1">
            {deltaText(stats.rhr7d, stats.rhr28d, " bpm", true)}
          </p>
        </div>

        <div className="rounded-xl bg-secondary/45 p-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Sommeil (7j)
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5 text-[#2e7d5f] dark:text-[#80c4a8]">
            {stats.sleep7dHours != null ? `${stats.sleep7dHours.toFixed(1)} h` : "—"}
          </p>
          <p className="text-[10.5px] text-muted-foreground mt-1">
            {deltaText(stats.sleep7dHours, stats.sleep28dHours, " h")}
          </p>
        </div>

        <div className="rounded-xl bg-secondary/45 p-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Poids lissé 7j
          </p>
          <p className="text-xl font-extrabold tabular-nums mt-0.5 text-[#8a6d1f] dark:text-[#ebe0a8]">
            {stats.weightMa7 != null ? `${stats.weightMa7.toFixed(1)} kg` : "—"}
          </p>
          <p className="text-[10.5px] text-muted-foreground mt-1">
            {stats.weightDelta28d != null
              ? `${stats.weightDelta28d >= 0 ? "+" : ""}${stats.weightDelta28d} kg sur 28j`
              : `${stats.loggedDays28d} check-in(s) sur 28j`}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
