"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import type { PmcPoint } from "@/lib/physiology/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function PlanPmcPreviewChart({
  series,
  today,
}: {
  series: PmcPoint[];
  today: string;
}) {
  if (series.length === 0) return null;
  const data = series.map((p) => ({
    date: p.date.slice(5),
    CTL: p.ctl,
    ATL: p.atl,
    TSB: p.tsb,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Projection PMC simulée du plan</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{
                  fontSize: 12,
                  borderRadius: 8,
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
              />
              <ReferenceLine x={today.slice(5)} stroke="#71717a" strokeDasharray="4 4" />
              <Area type="monotone" dataKey="TSB" fill="#a1a1aa" fillOpacity={0.14} stroke="#a1a1aa" isAnimationActive={false} />
              <Line type="monotone" dataKey="CTL" stroke="#f4f5f7" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="ATL" stroke="#71717a" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
