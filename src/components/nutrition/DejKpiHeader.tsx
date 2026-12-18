"use client";

import { motion } from "motion/react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import type { DailyDejResult } from "@/lib/nutrition/dej-engine";
import { Card, CardContent } from "@/components/ui/card";
import { RingGauge } from "@/components/ui/ring-gauge";
import { AnimatedValueText, SPRING_SOFT } from "@/components/ui/motion-primitives";

// Glucides (jaune mat), Protéines (mauve clair), Lipides (corail poudré)
const MACRO_COLORS = ["#e3ca83", "#c4b5fd", "#df7a88"];

export function DejKpiHeader({ dej }: { dej: DailyDejResult }) {
  const remaining = Math.round(dej.targetKcal - dej.intake.totalKcal);
  const intakePct =
    dej.targetKcal > 0 ? Math.round((dej.intake.totalKcal / dej.targetKcal) * 100) : 0;

  const pKcal = dej.targetMacros.proteinG * 4;
  const cKcal = dej.targetMacros.carbsG * 4;
  const fKcal = dej.targetMacros.fatG * 9;
  const totalMacroKcal = Math.max(1, pKcal + cKcal + fKcal);

  const recommendedChart = [
    {
      name: "Glucides",
      grams: Math.round(dej.targetMacros.carbsG),
      pct: Math.round((cKcal / totalMacroKcal) * 100),
      kcal: Math.round(cKcal),
    },
    {
      name: "Protéines",
      grams: Math.round(dej.targetMacros.proteinG),
      pct: Math.round((pKcal / totalMacroKcal) * 100),
      kcal: Math.round(pKcal),
    },
    {
      name: "Lipides",
      grams: Math.round(dej.targetMacros.fatG),
      pct: Math.round((fKcal / totalMacroKcal) * 100),
      kcal: Math.round(fKcal),
    },
  ];

  return (
    <Card>
      <CardContent className="p-4">
        <div className="grid gap-4 md:grid-cols-12 items-center">
          {/* Whoop v2 DEJ Ring */}
          <div className="md:col-span-3 flex justify-center">
            <RingGauge
              value={dej.intake.totalKcal}
              max={dej.targetKcal}
              size={116}
              strokeWidth={8.5}
              valueText={`${intakePct}%`}
              sublabel={`${Math.round(dej.intake.totalKcal)} kcal`}
              label="Objectif jour"
              tone={
                intakePct >= 85 && intakePct <= 112
                  ? "good"
                  : intakePct > 112
                    ? "warn"
                    : "neutral"
              }
            />
          </div>

          {/* Telemetry calorie KPIs */}
          <div className="md:col-span-4 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-border/70 bg-secondary/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                DEJ ({dej.tefMode === "fixed_point" ? "TEF moy." : "TEF réelle"})
              </p>
              <AnimatedValueText
                text={`${Math.round(dej.dejKcal)}`}
                className="block text-xl font-extrabold tabular-nums mt-0.5 text-[#6d5ca6] dark:text-[#c4b5fd]"
              />
              <p className="text-[11px] text-muted-foreground tabular-nums">
                Sport +{Math.round(dej.sportNetKcal + dej.metActivitiesNetKcal)} · {dej.netSteps} pas
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-secondary/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Cible {dej.kcalOffset !== 0 ? `(${dej.kcalOffset > 0 ? "+" : ""}${dej.kcalOffset})` : "jour"}
              </p>
              <AnimatedValueText
                text={`${Math.round(dej.targetKcal)}`}
                className="block text-xl font-extrabold tabular-nums mt-0.5"
              />
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {dej.weightKg} kg · TEF +{Math.round(dej.tefKcal)}
              </p>
            </div>

            <div className="rounded-xl border border-border/70 bg-secondary/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {remaining >= 0 ? "Reste" : "Surplus"}
              </p>
              <AnimatedValueText
                text={remaining >= 0 ? `${remaining}` : `+${Math.abs(remaining)}`}
                className={`block text-xl font-extrabold tabular-nums mt-0.5 ${
                  Math.abs(remaining) <= 200
                    ? "text-[#2e7d5f] dark:text-[#86ccb0]"
                    : remaining < -300
                      ? "text-[#8a6d1f] dark:text-[#e3ca83]"
                      : "text-foreground"
                }`}
              />
              <p className="text-[11px] text-muted-foreground">kcal vs cible</p>
            </div>

            <div className="rounded-xl border border-border/70 bg-secondary/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Bilan vs DEJ
              </p>
              <AnimatedValueText
                text={`${dej.balanceKcal >= 0 ? "+" : ""}${Math.round(dej.balanceKcal)}`}
                className="block text-xl font-extrabold tabular-nums mt-0.5"
              />
              <p className="text-[11px] text-muted-foreground">kcal net</p>
            </div>
          </div>

          {/* Recommended daily Macros circular chart + animated bars */}
          <div className="md:col-span-5 flex flex-col sm:flex-row items-center gap-3 rounded-xl border border-border/80 bg-secondary/30 p-3 min-w-0">
            <div className="h-24 w-24 sm:h-28 sm:w-28 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={recommendedChart}
                    dataKey="kcal"
                    nameKey="name"
                    innerRadius={28}
                    outerRadius={44}
                    paddingAngle={3}
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {recommendedChart.map((entry, idx) => (
                      <Cell key={entry.name} fill={MACRO_COLORS[idx]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => [`${val ?? 0} kcal`, "Recommandé"]}
                    contentStyle={{
                      fontSize: 11,
                      borderRadius: 10,
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex-1 w-full min-w-0 space-y-2 text-xs">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                Répartition recommandée / jour
              </p>
              {recommendedChart.map((m, idx) => (
                <div key={m.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: MACRO_COLORS[idx] }}
                      />
                      <span>{m.name}</span>
                    </span>
                    <span className="tabular-nums font-bold">
                      {m.grams} g{" "}
                      <span className="text-muted-foreground font-normal">({m.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${m.pct}%` }}
                      transition={{ ...SPRING_SOFT, delay: idx * 0.06 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: MACRO_COLORS[idx] }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
