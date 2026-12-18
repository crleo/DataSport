"use client";

import * as React from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import type { DailyDejResult } from "@/lib/nutrition/dej-engine";
import { setTefModeAction } from "@/actions/nutrition";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { RingGauge } from "@/components/ui/ring-gauge";

// Glucides (jaune mat), Protéines (mauve clair), Lipides (corail poudré)
const MACRO_COLORS = ["#e2cc8c", "#c4b5fd", "#df7a88"];

export function DejKpiHeader({ dej }: { dej: DailyDejResult }) {
  const [activeTef, setActiveTef] = React.useState<"fixed_point" | "real_intake">(dej.tefMode);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    setActiveTef(dej.tefMode);
  }, [dej.tefMode]);

  function onChangeTef(mode: "fixed_point" | "real_intake") {
    if (mode === activeTef) return;
    setActiveTef(mode);
    startTransition(async () => {
      await setTefModeAction(dej.date, mode);
    });
  }

  const remaining = Math.round(dej.targetKcal - dej.intake.totalKcal);
  const intakePct = dej.targetKcal > 0 ? Math.round((dej.intake.totalKcal / dej.targetKcal) * 100) : 0;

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
      <CardContent className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/70">
          <span className="text-[11px] font-medium text-muted-foreground">
            Mode TEF
          </span>
          <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-0.5 text-[11px]">
            <button
              type="button"
              disabled={pending}
              onClick={() => onChangeTef("fixed_point")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors cursor-pointer",
                activeTef === "fixed_point"
                  ? "bg-primary/15 text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Point fixe
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => onChangeTef("real_intake")}
              className={cn(
                "rounded-md px-2.5 py-1 transition-colors cursor-pointer",
                activeTef === "real_intake"
                  ? "bg-primary/15 text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Calories consommées
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-12 items-center">
          {/* Whoop-style circular intake / DEJ ring */}
          <div className="md:col-span-3 flex justify-center">
            <RingGauge
              value={dej.intake.totalKcal}
              max={dej.targetKcal}
              size={112}
              strokeWidth={8}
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

          {/* Core calorie KPIs */}
          <div className="md:col-span-4 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-secondary/50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                DEJ ({dej.tefMode === "fixed_point" ? "TEF moy." : "TEF réelle"})
              </p>
              <p className="text-xl font-bold tabular-nums mt-0.5">
                {Math.round(dej.dejKcal)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Sport +{Math.round(dej.sportNetKcal + dej.metActivitiesNetKcal)} · {dej.netSteps} pas
              </p>
            </div>

            <div className="rounded-xl bg-secondary/50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Cible {dej.kcalOffset !== 0 ? `(${dej.kcalOffset > 0 ? "+" : ""}${dej.kcalOffset})` : "jour"}
              </p>
              <p className="text-xl font-bold tabular-nums mt-0.5">
                {Math.round(dej.targetKcal)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {dej.weightKg} kg · TEF +{Math.round(dej.tefKcal)}
              </p>
            </div>

            <div className="rounded-xl bg-secondary/50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {remaining >= 0 ? "Reste" : "Surplus"}
              </p>
              <p
                className={`text-xl font-bold tabular-nums mt-0.5 ${
                  Math.abs(remaining) <= 200
                    ? "text-[#2e7d5f] dark:text-[#86ccb0]"
                    : remaining < -300
                      ? "text-[#8a6d1f] dark:text-[#e2cc8c]"
                      : "text-foreground"
                }`}
              >
                {remaining >= 0 ? remaining : `+${Math.abs(remaining)}`}
              </p>
              <p className="text-[11px] text-muted-foreground">kcal vs cible</p>
            </div>

            <div className="rounded-xl bg-secondary/50 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Bilan vs DEJ
              </p>
              <p className="text-xl font-bold tabular-nums mt-0.5">
                {dej.balanceKcal >= 0 ? "+" : ""}
                {Math.round(dej.balanceKcal)}
              </p>
              <p className="text-[11px] text-muted-foreground">kcal net</p>
            </div>
          </div>

          {/* Recommended daily Macros circular chart (Glucides / Protéines / Lipides) */}
          <div className="md:col-span-5 flex flex-col xs:flex-row sm:flex-row items-center gap-3 rounded-xl border border-border/80 bg-secondary/25 p-3 min-w-0">
            <div className="h-24 w-24 sm:h-28 sm:w-28 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={recommendedChart}
                    dataKey="kcal"
                    nameKey="name"
                    innerRadius={26}
                    outerRadius={42}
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
                      borderRadius: 8,
                      backgroundColor: "var(--card)",
                      borderColor: "var(--border)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex-1 w-full min-w-0 space-y-1.5 text-xs">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                Répartition recommandée / jour
              </p>
              {recommendedChart.map((m, idx) => (
                <div key={m.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: MACRO_COLORS[idx] }}
                    />
                    <span>{m.name}</span>
                  </span>
                  <span className="tabular-nums font-semibold">
                    {m.grams} g{" "}
                    <span className="text-muted-foreground font-normal">({m.pct}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
