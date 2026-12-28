"use client";

import * as React from "react";
import { motion } from "framer-motion";
import type { DailyDejResult } from "@/lib/nutrition/dej-engine";
import { setTefModeAction } from "@/actions/nutrition";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { RingGauge } from "@/components/ui/ring-gauge";
import { MacroDonutRing } from "@/components/ui/macro-donut-ring";

// Glucides (jaune clair mat), Protéines (mauve clair), Lipides (corail poudré mat)
const MACRO_COLORS = ["#ebe0a8", "#c4b5fd", "#df8a96"];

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
  const intakePct =
    dej.targetKcal > 0 ? Math.round((dej.intake.totalKcal / dej.targetKcal) * 100) : 0;

  const pKcal = dej.targetMacros.proteinG * 4;
  const cKcal = dej.targetMacros.carbsG * 4;
  const fKcal = dej.targetMacros.fatG * 9;
  const totalMacroKcal = Math.max(1, pKcal + cKcal + fKcal);

  const recommendedSlices = [
    {
      name: "Glucides",
      grams: Math.round(dej.targetMacros.carbsG),
      consumed: Math.round(dej.intake.carbsMealG + dej.intake.carbsEffortG),
      pct: Math.round((cKcal / totalMacroKcal) * 100),
      kcal: Math.round(cKcal),
      color: MACRO_COLORS[0],
    },
    {
      name: "Protéines",
      grams: Math.round(dej.targetMacros.proteinG),
      consumed: Math.round(dej.intake.proteinG),
      pct: Math.round((pKcal / totalMacroKcal) * 100),
      kcal: Math.round(pKcal),
      color: MACRO_COLORS[1],
    },
    {
      name: "Lipides",
      grams: Math.round(dej.targetMacros.fatG),
      consumed: Math.round(dej.intake.fatG),
      pct: Math.round((fKcal / totalMacroKcal) * 100),
      kcal: Math.round(fKcal),
      color: MACRO_COLORS[2],
    },
  ];

  return (
    <Card className="matte-hero">
      <CardContent className="p-4 sm:p-5 space-y-4">
        {/* TEF Mode sliding switch */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/70">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Mode TEF
            </span>
            <p className="text-[11px] text-muted-foreground">
              {activeTef === "fixed_point"
                ? "TEF fixe (point fixe énergétique)"
                : "TEF réelle (selon apports saisis)"}
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-border bg-secondary/50 p-0.5 text-[11px]">
            {(
              [
                { key: "fixed_point", label: "TEF fixe" },
                { key: "real_intake", label: "TEF réelle" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={pending}
                onClick={() => onChangeTef(opt.key)}
                className={cn(
                  "relative rounded-lg px-3 py-1.5 font-semibold cursor-pointer transition-colors",
                  activeTef === opt.key ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {activeTef === opt.key && (
                  <motion.span
                    layoutId="tef-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#c4b5fd]/20 border border-[#c4b5fd]/30"
                  />
                )}
                <span className="relative">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Double animated particle circles + KPI grid */}
        <div className="grid gap-4 lg:grid-cols-12 items-center">
          {/* Circle 1: Daily Calories Ring with particles */}
          <div className="lg:col-span-3 flex flex-col items-center">
            <RingGauge
              value={dej.intake.totalKcal}
              max={dej.targetKcal}
              size={124}
              strokeWidth={9}
              valueText={`${Math.round(dej.dejKcal)}`}
              sublabel={`${Math.round(dej.intake.totalKcal)} kcal (${intakePct}%)`}
              label="Calories du jour"
              tone={
                intakePct >= 85 && intakePct <= 112
                  ? "good"
                  : intakePct > 112
                    ? "warn"
                    : "yellow"
              }
            />
          </div>

          {/* Core calorie KPIs */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-2xl border border-border/70 bg-secondary/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                DEJ ({dej.tefMode === "fixed_point" ? "TEF fixe" : "TEF réelle"})
              </p>
              <p className="text-xl font-extrabold tabular-nums mt-0.5">
                {Math.round(dej.dejKcal)}
              </p>
              <p className="text-[10.5px] text-muted-foreground">
                Sport +{Math.round(dej.sportNetKcal + dej.metActivitiesNetKcal)} · {dej.netSteps} pas
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-secondary/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Cible {dej.kcalOffset !== 0 ? `(${dej.kcalOffset > 0 ? "+" : ""}${dej.kcalOffset})` : "jour"}
              </p>
              <p className="text-xl font-extrabold tabular-nums mt-0.5">
                {Math.round(dej.targetKcal)}
              </p>
              <p className="text-[10.5px] text-muted-foreground">
                {dej.weightKg} kg · TEF +{Math.round(dej.tefKcal)}
              </p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-secondary/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {remaining >= 0 ? "Reste" : "Surplus"}
              </p>
              <p
                className={cn(
                  "text-xl font-extrabold tabular-nums mt-0.5",
                  Math.abs(remaining) <= 200
                    ? "text-[#2e7d5f] dark:text-[#80c4a8]"
                    : remaining < -300
                      ? "text-[#8a6d1f] dark:text-[#ebe0a8]"
                      : "text-foreground"
                )}
              >
                {remaining >= 0 ? remaining : `+${Math.abs(remaining)}`}
              </p>
              <p className="text-[10.5px] text-muted-foreground">kcal vs cible</p>
            </div>

            <div className="rounded-2xl border border-border/70 bg-secondary/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Bilan vs DEJ
              </p>
              <p className="text-xl font-extrabold tabular-nums mt-0.5">
                {dej.balanceKcal >= 0 ? "+" : ""}
                {Math.round(dej.balanceKcal)}
              </p>
              <p className="text-[10.5px] text-muted-foreground">kcal net</p>
            </div>
          </div>

          {/* Circle 2: Recommended Macros Distribution Donut with particles */}
          <div className="lg:col-span-5 flex flex-col sm:flex-row items-center gap-3.5 rounded-2xl border border-border/80 bg-secondary/25 p-3.5 min-w-0">
            <MacroDonutRing
              slices={recommendedSlices}
              centerValue={`${Math.round(dej.targetKcal)}`}
              centerSublabel="kcal cible"
              size={112}
              strokeWidth={8.5}
            />

            <div className="flex-1 w-full min-w-0 space-y-2 text-xs">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
                Répartition recommandée
              </p>
              {recommendedSlices.map((m) => {
                const pctDone = m.grams > 0 ? Math.min(100, Math.round((m.consumed / m.grams) * 100)) : 0;
                return (
                  <div key={m.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-medium">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: m.color }}
                        />
                        <span>{m.name}</span>
                      </span>
                      <span className="tabular-nums font-bold">
                        {m.grams} g{" "}
                        <span className="text-muted-foreground font-normal">({m.pct}%)</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pctDone}%`, backgroundColor: m.color }}
                        />
                      </div>
                      <span className="text-[10px] text-muted-foreground tabular-nums w-10 text-right">
                        {m.consumed} g
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
