"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { LoadRecoveryCorrelation } from "@/lib/physiology/recovery";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function LoadRecoveryScatterCard({
  correlation,
}: {
  correlation: LoadRecoveryCorrelation;
}) {
  const [metric, setMetric] = React.useState<"hrv" | "energy">("hrv");
  const data = correlation.points
    .filter((p) => (metric === "hrv" ? p.hrvMs != null : p.energy != null))
    .map((p) => ({
      date: p.date,
      x: p.load3dTss,
      y: metric === "hrv" ? p.hrvMs! : p.energy!,
    }));

  const r = metric === "hrv" ? correlation.hrvCorrelationR : correlation.energyCorrelationR;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <CardTitle>Corrélation Charge 3j (TSS) ↔ Récupération</CardTitle>
          <p className="text-[11px] text-muted-foreground">
            Impact de la charge cumulée J-3..J-1 sur le ressenti du matin
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {r != null && (
            <Badge variant="outline">
              r = {r >= 0 ? `+${r.toFixed(2)}` : r.toFixed(2)}
            </Badge>
          )}
          <div className="inline-flex rounded-lg border border-border p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setMetric("hrv")}
              className={`rounded-md px-2 py-0.5 cursor-pointer ${
                metric === "hrv" ? "bg-secondary font-semibold" : "text-muted-foreground"
              }`}
            >
              HRV
            </button>
            <button
              type="button"
              onClick={() => setMetric("energy")}
              className={`rounded-md px-2 py-0.5 cursor-pointer ${
                metric === "energy" ? "bg-secondary font-semibold" : "text-muted-foreground"
              }`}
            >
              Énergie
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {data.length < 3 ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            Pas assez de jours avec check-in + charge pour calculer la corrélation.
          </p>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis
                  type="number"
                  dataKey="x"
                  name="Charge 3j"
                  unit=" TSS"
                  tick={{ fontSize: 10 }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name={metric === "hrv" ? "HRV" : "Énergie"}
                  unit={metric === "hrv" ? " ms" : "/5"}
                  tick={{ fontSize: 10 }}
                  domain={metric === "energy" ? [1, 5] : ["auto", "auto"]}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                  }}
                />
                <Scatter
                  name="Jours"
                  data={data}
                  fill={metric === "hrv" ? "#80c4a8" : "#c4b5fd"}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
