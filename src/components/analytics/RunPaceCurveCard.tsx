"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import type { RunPaceModel } from "@/lib/physiology/curves";
import { formatDuration, formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function RunPaceCurveCard({ model }: { model: RunPaceModel }) {
  const hasData = model.points.some((p) => p.allTimePaceSec != null || p.periodPaceSec != null);

  if (!hasData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Courbe d&apos;Allure Maximale Soutenue &amp; Vitesse Critique</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Aucune série de vitesse course disponible. Importe des fichiers .fit / Strava pour générer ta courbe d&apos;allure.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="matte-hero">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle>Courbe d&apos;Allure Maximale (30s → 2h) &amp; Vitesse Critique</CardTitle>
          <p className="text-[11px] text-muted-foreground mt-1">
            Meilleure allure soutenue par durée — période active vs record historique
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {model.csPaceSecKm != null && (
            <span className="rounded-full border border-[#c4b5fd]/40 bg-[#c4b5fd]/15 px-2.5 py-1 font-bold text-[#6d5ca6] dark:text-[#c4b5fd] tabular-nums">
              CS {formatPace(model.csPaceSecKm)}
            </span>
          )}
          {model.dPrimeM != null && (
            <span className="rounded-full border border-[#ebe0a8]/40 bg-[#ebe0a8]/15 px-2.5 py-1 font-bold text-[#8a6d1f] dark:text-[#ebe0a8] tabular-nums">
              D&apos; {model.dPrimeM} m
            </span>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={model.points} margin={{ top: 8, right: 10, left: -6, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
              <XAxis dataKey="label" tick={{ fontSize: 10.5 }} />
              <YAxis
                reversed
                domain={["auto", "auto"]}
                tick={{ fontSize: 10 }}
                tickFormatter={(v: number) => formatPace(v).replace(" /km", "")}
              />
              <Tooltip
                contentStyle={{
                  fontSize: 11.5,
                  borderRadius: 12,
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
                formatter={(val, name, item) => {
                  if (typeof val !== "number") return ["—", String(name)];
                  const p = item?.payload;
                  const meta =
                    name === "Période"
                      ? p?.periodDate ? ` · ${p.periodDate} (${p.periodTitle})` : ""
                      : p?.allTimeDate ? ` · ${p.allTimeDate} (${p.allTimeTitle})` : "";
                  return [`${formatPace(val)} (${(3600 / val).toFixed(1)} km/h)${meta}`, String(name)];
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                type="monotone"
                dataKey="allTimePaceSec"
                name="Record historique"
                stroke="#ebe0a8"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 2.5 }}
                connectNulls
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="periodPaceSec"
                name="Période"
                stroke="#c4b5fd"
                strokeWidth={2.6}
                dot={{ r: 3.5 }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Durability-adjusted race predictions from CS / D' */}
        {model.predictions.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-border/60">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
              Prédictions de chrono (CS + ajustement durabilité réelle)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {model.predictions.map((pred) => (
                <div
                  key={pred.label}
                  className="rounded-xl border border-border/80 bg-secondary/40 px-3 py-2"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {pred.label}
                  </p>
                  <p className="text-base font-extrabold tabular-nums mt-0.5">
                    {formatDuration(pred.timeSec)}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground tabular-nums">
                    {formatPace(pred.paceSecKm)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
