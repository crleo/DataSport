import type { WorkoutRow } from "@/db/schema";
import type { WorkoutAnalyticsData } from "@/lib/schemas/workout";
import type { Baseline28d } from "@/lib/physiology/labs";
import { formatSportStepsSourceLabel } from "@/lib/nutrition/energy-models";
import { cn } from "@/lib/utils";

interface MetricTile {
  label: string;
  value: string;
  sub?: string;
  delta?: { text: string; good: boolean | null } | null;
}

function makeDelta(
  current: number | null | undefined,
  base: number | null | undefined,
  opts: { unit?: string; higherIsBetter?: boolean; pct?: boolean; decimals?: number } = {}
): MetricTile["delta"] {
  if (current == null || base == null || base === 0) return null;
  const diff = current - base;
  if (Math.abs(diff) < 0.005) return { text: "= moy. 28j", good: null };
  const sign = diff > 0 ? "+" : "";
  const text = opts.pct
    ? `${sign}${((diff / Math.abs(base)) * 100).toFixed(1)}% vs 28j`
    : `${sign}${diff.toFixed(opts.decimals ?? 1)}${opts.unit ?? ""} vs 28j`;
  const good =
    opts.higherIsBetter == null ? null : opts.higherIsBetter ? diff > 0 : diff < 0;
  return { text, good };
}

export function SessionMetricsGrid({
  workout,
  analytics,
  baseline,
}: {
  workout: WorkoutRow;
  analytics: WorkoutAnalyticsData;
  baseline: Baseline28d;
}) {
  const bio = analytics.biomechanics;
  const eco = analytics.economy;
  const dur = analytics.durability;

  const tiles: MetricTile[] = [];

  if (workout.sport === "run") {
    if (analytics.efficiencyFactor != null) {
      tiles.push({
        label: "Économie (EF)",
        value: analytics.efficiencyFactor.toFixed(2),
        sub: "(m/min) / bpm",
        delta: makeDelta(analytics.efficiencyFactor, baseline.ef, { pct: true, higherIsBetter: true }),
      });
    }
    if (eco?.beatsPerKm != null) {
      tiles.push({
        label: "Coût cardiaque",
        value: `${eco.beatsPerKm}`,
        sub: "battements / km",
        delta: makeDelta(eco.beatsPerKm, baseline.beatsPerKm, { unit: "", decimals: 0, higherIsBetter: false }),
      });
    }
    if (eco?.runningEconomyIndex != null) {
      tiles.push({
        label: "Indice Économie",
        value: `${eco.runningEconomyIndex}/100`,
        sub: eco.runningCostWPerKgMs ? `Coût ${eco.runningCostWPerKgMs} J/kg/m` : "Proxy NGP/FC",
        delta: makeDelta(eco.runningEconomyIndex, baseline.economyIndex, { unit: " pts", decimals: 0, higherIsBetter: true }),
      });
    }
    if (dur?.score != null) {
      tiles.push({
        label: "Durabilité",
        value: `${dur.score}/100`,
        sub: analytics.decouplingPct != null ? `Pa:Hr ${analytics.decouplingPct > 0 ? "+" : ""}${analytics.decouplingPct}%` : undefined,
        delta: makeDelta(dur.score, baseline.durabilityScore, { unit: " pts", decimals: 0, higherIsBetter: true }),
      });
    }
    if (bio?.avgCadenceSpm != null) {
      tiles.push({
        label: "Cadence",
        value: `${bio.avgCadenceSpm}`,
        sub: "pas / min (spm)",
        delta: makeDelta(bio.avgCadenceSpm, baseline.cadence, { unit: " spm", decimals: 1 }),
      });
    }
    if (analytics.energy?.sportSteps != null && analytics.energy.sportSteps > 0) {
      tiles.push({
        label: "Pas séance",
        value: analytics.energy.sportSteps.toLocaleString("fr-FR"),
        sub: formatSportStepsSourceLabel(analytics.energy.sportStepsSource),
      });
    }
    if (bio?.avgStrideLengthM != null) {
      tiles.push({
        label: "Longueur de foulée",
        value: `${bio.avgStrideLengthM.toFixed(2)} m`,
        sub: bio.strideLengthSource === "fit" ? "Capteur .fit" : "Calculée vitesse/cad.",
        delta: makeDelta(bio.avgStrideLengthM, baseline.strideLengthM, { unit: " m", decimals: 2 }),
      });
    }
    if (bio?.avgVerticalRatioPct != null) {
      tiles.push({
        label: "Ratio vertical",
        value: `${bio.avgVerticalRatioPct.toFixed(1)} %`,
        sub: bio.avgVerticalOscCm != null ? `Oscillation ${bio.avgVerticalOscCm} cm` : "Rebond / foulée",
        delta: makeDelta(bio.avgVerticalRatioPct, baseline.verticalRatioPct, { unit: "%", decimals: 1, higherIsBetter: false }),
      });
    }
    if (bio?.avgGctMs != null) {
      tiles.push({
        label: "Contact au sol (GCT)",
        value: `${bio.avgGctMs} ms`,
        sub: bio.avgGctBalancePct != null ? `Équilibre G ${bio.avgGctBalancePct}%` : "Temps d'appui",
        delta: makeDelta(bio.avgGctMs, baseline.gctMs, { unit: " ms", decimals: 0, higherIsBetter: false }),
      });
    }
    if (bio?.avgRunningPowerW != null) {
      tiles.push({
        label: "Puissance course",
        value: `${bio.avgRunningPowerW} W`,
        sub: "Moyenne séance",
      });
    }
  } else if (workout.sport === "bike") {
    if (eco?.cyclingEfWPerBpm != null) {
      tiles.push({
        label: "Efficience (EF)",
        value: `${eco.cyclingEfWPerBpm.toFixed(2)}`,
        sub: "W / bpm",
        delta: makeDelta(eco.cyclingEfWPerBpm, baseline.cyclingEf, { pct: true, higherIsBetter: true }),
      });
    }
    if (eco?.bikeWPerKg != null) {
      tiles.push({
        label: "Puissance rel.",
        value: `${eco.bikeWPerKg.toFixed(2)}`,
        sub: "W / kg (NP)",
        delta: makeDelta(eco.bikeWPerKg, baseline.bikeWPerKg, { unit: "", decimals: 2, higherIsBetter: true }),
      });
    }
    if (dur?.score != null) {
      tiles.push({
        label: "Durabilité",
        value: `${dur.score}/100`,
        sub: analytics.decouplingPct != null ? `Pw:Hr ${analytics.decouplingPct > 0 ? "+" : ""}${analytics.decouplingPct}%` : undefined,
        delta: makeDelta(dur.score, baseline.durabilityScore, { unit: " pts", decimals: 0, higherIsBetter: true }),
      });
    }
    if (bio?.variabilityIndex != null) {
      tiles.push({
        label: "Variabilité (VI)",
        value: `${bio.variabilityIndex.toFixed(2)}`,
        sub: "NP / Puiss. moy.",
        delta: makeDelta(bio.variabilityIndex, baseline.vi, { unit: "", decimals: 2, higherIsBetter: false }),
      });
    }
    if (bio?.avgBikeCadenceRpm != null) {
      tiles.push({
        label: "Cadence vélo",
        value: `${bio.avgBikeCadenceRpm}`,
        sub: "tours / min",
        delta: makeDelta(bio.avgBikeCadenceRpm, baseline.cadence, { unit: " rpm", decimals: 0 }),
      });
    }
    if (bio?.avgLrBalancePct != null) {
      tiles.push({
        label: "Équilibre G / D",
        value: `${bio.avgLrBalancePct}% / ${(100 - bio.avgLrBalancePct).toFixed(1)}%`,
        sub: "Capteur puissance",
      });
    }
  }

  if (tiles.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          Biomécanique, Économie &amp; Efficience
        </p>
        {baseline.count > 0 && (
          <span className="text-[11px] text-muted-foreground">
            Comparé à {baseline.count} sortie{baseline.count > 1 ? "s" : ""} (28j)
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {tiles.map((t) => (
          <div
            key={t.label}
            className="matte-card rounded-2xl border border-border/90 p-3.5 space-y-1"
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {t.label}
            </p>
            <p className="text-xl font-extrabold tracking-tight tabular-nums leading-tight">
              {t.value}
            </p>
            {t.sub && <p className="text-[11px] text-muted-foreground truncate">{t.sub}</p>}
            {t.delta && (
              <span
                className={cn(
                  "inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums mt-0.5",
                  t.delta.good === true
                    ? "bg-[#80c4a8]/15 text-[#2e7d5f] dark:text-[#80c4a8]"
                    : t.delta.good === false
                      ? "bg-[#df8492]/15 text-[#b84b5d] dark:text-[#df8492]"
                      : "bg-secondary text-muted-foreground"
                )}
              >
                {t.delta.text}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
