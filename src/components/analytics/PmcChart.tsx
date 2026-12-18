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
  Legend,
  ReferenceLine,
} from "recharts";
import type { PmcPoint } from "@/lib/physiology/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function PmcChart({
  series,
  current,
  today,
}: {
  series: PmcPoint[];
  current: { ctl: number; atl: number; tsb: number; acwr: number | null };
  today: string;
}) {
  const data = series.map((p) => ({
    date: p.date.slice(5),
    rawDate: p.date,
    CTL: p.ctl,
    ATL: p.atl,
    TSB: p.tsb,
  }));

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>PMC — Forme (CTL), Fatigue (ATL), Fraîcheur (TSB) &amp; Projection +14j</CardTitle>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">CTL (42j)</p>
            <p className="text-lg font-bold text-[#6d5ca6] dark:text-[#c4b5fd]">{current.ctl}</p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">ATL (7j)</p>
            <p className="text-lg font-bold text-[#a84252] dark:text-[#e895a1]">{current.atl}</p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">TSB (Fraîcheur)</p>
            <p
              className={`text-lg font-bold ${
                current.tsb < -25
                  ? "text-[#df7a88]"
                  : current.tsb >= 0
                    ? "text-[#2e7d5f] dark:text-[#86ccb0]"
                    : "text-[#8a6d1f] dark:text-[#e2cc8c]"
              }`}
            >
              {current.tsb >= 0 ? `+${current.tsb}` : current.tsb}
            </p>
          </div>
          <div className="rounded-lg bg-secondary/50 p-2.5">
            <p className="text-muted-foreground">ACWR (ATL/CTL)</p>
            <p
              className={`text-lg font-bold ${
                (current.acwr ?? 0) > 1.35 ? "text-amber-500" : "text-foreground"
              }`}
            >
              {current.acwr != null ? current.acwr.toFixed(2) : "—"}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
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
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine x={today.slice(5)} stroke="#94a3b8" strokeDasharray="4 4" />
              <ReferenceLine y={0} stroke="#64748b" strokeOpacity={0.4} />
              <Area type="monotone" dataKey="TSB" fill="#e2cc8c" fillOpacity={0.14} stroke="#e2cc8c" strokeWidth={1.5} isAnimationActive={false} />
              <Line type="monotone" dataKey="CTL" stroke="#c4b5fd" strokeWidth={2} dot={false} isAnimationActive={false} />
              <Line type="monotone" dataKey="ATL" stroke="#df7a88" strokeWidth={1.75} dot={false} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
