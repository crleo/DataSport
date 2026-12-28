"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { DistributionBin } from "@/lib/physiology/curves";
import { formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const ZONE_FILL = {
  Z1: "#80c4a8",
  Z2: "#ebe0a8",
  Z3: "#df8492",
} as const;

export function PaceDistributionCard({
  bins,
  lt1PaceSec,
  lt2PaceSec,
}: {
  bins: DistributionBin[];
  lt1PaceSec: number;
  lt2PaceSec: number;
}) {
  if (bins.length === 0) return null;

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle>Répartition des allures travaillées (tranches 15 s/km)</CardTitle>
          <p className="text-[11px] text-muted-foreground mt-1">
            Temps cumulé par tranche · LT1 {formatPace(lt1PaceSec)} · LT2 {formatPace(lt2PaceSec)}
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10.5px] font-semibold">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#80c4a8]" />Z1</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#ebe0a8]" />Z2</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#df8492]" />Z3</span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bins} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.16} />
              <XAxis dataKey="label" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} unit="m" />
              <Tooltip
                contentStyle={{
                  fontSize: 11.5,
                  borderRadius: 12,
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                }}
                formatter={(val) => [`${val} min`, "Temps passé"]}
                labelFormatter={(l) => `Tranche ${l} /km`}
              />
              <Bar dataKey="minutes" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                {bins.map((b) => (
                  <Cell key={b.key} fill={ZONE_FILL[b.zone]} fillOpacity={0.85} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
