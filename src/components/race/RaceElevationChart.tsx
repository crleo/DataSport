"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { RaceProfilePoint } from "@/lib/race/gpx-race-planner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function RaceElevationChart({
  points,
  distanceM,
  elevationGainM,
  elevationLossM,
  onHoverKm,
}: {
  points: RaceProfilePoint[];
  distanceM: number;
  elevationGainM: number;
  elevationLossM: number;
  onHoverKm?: (km: number | null) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>Profil altimétrique GPX</CardTitle>
        <span className="text-xs text-muted-foreground tabular-nums">
          {(distanceM / 1000).toFixed(1)} km · D+ {Math.round(elevationGainM)}m · D− {Math.round(elevationLossM)}m
        </span>
      </CardHeader>
      <CardContent>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={points}
              margin={{ top: 6, right: 8, left: -16, bottom: 0 }}
              onMouseMove={(state) => {
                if (!onHoverKm) return;
                const idx = typeof state?.activeTooltipIndex === "number" ? state.activeTooltipIndex : -1;
                const pt = idx >= 0 ? points[idx] : null;
                onHoverKm(pt ? pt.km : null);
              }}
              onMouseLeave={() => onHoverKm?.(null)}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
              <XAxis dataKey="km" tick={{ fontSize: 10 }} unit=" km" />
              <YAxis tick={{ fontSize: 10 }} unit="m" />
              <Tooltip
                contentStyle={{
                  fontSize: 12,
                  borderRadius: 8,
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
              />
              <Area
                type="monotone"
                dataKey="ele"
                name="Altitude (m)"
                stroke="#f4f5f7"
                fill="#f4f5f7"
                fillOpacity={0.14}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
