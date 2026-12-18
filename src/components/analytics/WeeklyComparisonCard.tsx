"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { WeeklyVolumeBucket } from "@/lib/physiology/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StaggerContainer, StaggerItem } from "@/components/ui/motion-primitives";

function deltaBadge(cur: number, prev: number) {
  if (prev <= 0 && cur <= 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
        <Minus className="h-3 w-3" /> 0%
      </span>
    );
  }
  if (prev <= 0) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full border border-[#6fb89c]/30 bg-[#6fb89c]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#2e7d5f] dark:text-[#86ccb0]">
        <ArrowUpRight className="h-3 w-3" /> Nouveau
      </span>
    );
  }
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (pct === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
        <Minus className="h-3 w-3" /> 0%
      </span>
    );
  }
  const positive = pct > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
        positive
          ? pct > 30
            ? "border-[#e3ca83]/35 bg-[#e3ca83]/15 text-[#8a6d1f] dark:text-[#e3ca83]"
            : "border-[#6fb89c]/30 bg-[#6fb89c]/15 text-[#2e7d5f] dark:text-[#86ccb0]"
          : "border-[#c4b5fd]/30 bg-[#c4b5fd]/15 text-[#6d5ca6] dark:text-[#c4b5fd]"
      }`}
    >
      {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      {positive ? `+${pct}%` : `${pct}%`}
    </span>
  );
}

/** Expressive Whoop / Campus Coach weekly comparison strip (Current week S vs previous week S-1). */
export function WeeklyComparisonCard({ buckets }: { buckets: WeeklyVolumeBucket[] }) {
  if (buckets.length < 2) return null;
  const cur = buckets[buckets.length - 1];
  const prev = buckets[buckets.length - 2];

  const items = [
    {
      label: "Volume",
      val: `${cur.totalHours.toFixed(1)} h`,
      prevLabel: `${prev.totalHours.toFixed(1)} h`,
      cur: cur.totalHours,
      prev: prev.totalHours,
    },
    {
      label: "Distance",
      val: `${cur.totalKm.toFixed(1)} km`,
      prevLabel: `${prev.totalKm.toFixed(1)} km`,
      cur: cur.totalKm,
      prev: prev.totalKm,
    },
    {
      label: "Charge (TSS)",
      val: `${Math.round(cur.totalTss)}`,
      prevLabel: `${Math.round(prev.totalTss)}`,
      cur: cur.totalTss,
      prev: prev.totalTss,
    },
    {
      label: "Dénivelé D+",
      val: `${Math.round(cur.totalElevationM)} m`,
      prevLabel: `${Math.round(prev.totalElevationM)} m`,
      cur: cur.totalElevationM,
      prev: prev.totalElevationM,
    },
  ];

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle>Bilan semaine (S vs S−1)</CardTitle>
        <span className="text-[11px] font-medium text-muted-foreground">
          {cur.label} vs {prev.label}
        </span>
      </CardHeader>
      <CardContent>
        <StaggerContainer className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          {items.map((it) => (
            <StaggerItem
              key={it.label}
              className="rounded-xl border border-border/70 bg-secondary/45 p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {it.label}
                </span>
                {deltaBadge(it.cur, it.prev)}
              </div>
              <p className="text-base sm:text-lg font-extrabold tabular-nums">{it.val}</p>
              <p className="text-[10px] text-muted-foreground tabular-nums">
                Sem. préc. : {it.prevLabel}
              </p>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </CardContent>
    </Card>
  );
}
