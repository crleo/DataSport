"use client";

import * as React from "react";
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
import type { BikePowerModel } from "@/lib/physiology/curves";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function BikePowerCurveCard({ model }: { model: BikePowerModel }) {
  const [unit, setUnit] = React.useState<"w" | "wkg">("w");
  const hasData = model.points.some((p) => p.allTimeW != null || p.periodW != null);

  if (!hasData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Courbe de Puissance Maximale (MMP : 5s → 2h)</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Aucune série de puissance vélo enregistrée. Importe un fichier .fit avec capteur de puissance pour générer ta courbe MMP.
        </CardContent>
      </Card>
    );
  }

  const periodKey = unit === "w" ? "periodW" : "periodWkg";
  const allKey = unit === "w" ? "allTimeW" : "allTimeWkg";
  const unitLabel = unit === "w" ? "W" : "W/kg";

  return (
    <Card className="matte-hero">
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle>Courbe de Puissance Maximale (MMP : 5s → 2h)</CardTitle>
          <p className="text-[11px] text-muted-foreground mt-1">
            Meilleure puissance moyenne soutenue — période active vs record historique
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {model.cpW != null && (
            <span className="rounded-full border border-[#c4b5fd]/40 bg-[#c4b5fd]/15 px-2.5 py-1 font-bold text-[#6d5ca6] dark:text-[#c4b5fd] tabular-nums">
              CP {model.cpW} W
            </span>
          )}
          {model.wPrimeKj != null && (
            <span className="rounded-full border border-[#ebe0a8]/40 bg-[#ebe0a8]/15 px-2.5 py-1 font-bold text-[#8a6d1f] dark:text-[#ebe0a8] tabular-nums">
              W&apos; {model.wPrimeKj} kJ
            </span>
          )}
          {model.eFtpW != null && (
            <span className="rounded-full border border-[#80c4a8]/40 bg-[#80c4a8]/15 px-2.5 py-1 font-bold text-[#2e7d5f] dark:text-[#80c4a8] tabular-nums">
              eFTP {model.eFtpW} W
            </span>
          )}
          <div className="inline-flex rounded-xl border border-border bg-secondary/60 p-0.5 text-[11px]">
            {(["w", "wkg"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={cn(
                  "rounded-lg px-2 py-0.5 font-semibold cursor-pointer",
                  unit === u ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
                )}
              >
                {u === "w" ? "Watts" : "W/kg"}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="h-68 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={model.points} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
              <XAxis dataKey="label" tick={{ fontSize: 10.5 }} />
              <YAxis tick={{ fontSize: 10 }} unit={unit === "w" ? "W" : ""} domain={["auto", "auto"]} />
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
                  return [`${val} ${unitLabel}${meta}`, String(name)];
                }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                type="monotone"
                dataKey={allKey}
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
                dataKey={periodKey}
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
      </CardContent>
    </Card>
  );
}
