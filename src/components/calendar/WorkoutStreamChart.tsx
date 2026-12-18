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
} from "recharts";
import type { WorkoutStreamsData } from "@/lib/schemas/workout";

export function WorkoutStreamChart({ workoutId }: { workoutId: string }) {
  const [streams, setStreams] = React.useState<WorkoutStreamsData | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/workouts/${workoutId}/streams`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setStreams(d.streams ?? null);
      })
      .catch(() => {
        if (!cancelled) setStreams(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [workoutId]);

  if (loading) {
    return (
      <div className="h-44 rounded-lg bg-secondary/40 animate-pulse flex items-center justify-center text-xs text-muted-foreground">
        Chargement des séries temporelles...
      </div>
    );
  }

  if (!streams || streams.t.length < 2) {
    return (
      <p className="text-xs text-muted-foreground">
        Aucune série temporelle enregistrée (importez un fichier .fit/.gpx ou Strava).
      </p>
    );
  }

  // Downsample to <= 180 points for snappy rendering on iPhone
  const stride = Math.max(1, Math.floor(streams.t.length / 180));
  const data = [];
  for (let i = 0; i < streams.t.length; i += stride) {
    data.push({
      min: Math.round((streams.t[i] / 60) * 10) / 10,
      hr: streams.hr?.[i] ?? null,
      power: streams.power?.[i] ?? null,
      elev: streams.elev?.[i] ?? null,
    });
  }

  const hasHr = data.some((d) => d.hr != null);
  const hasPower = data.some((d) => d.power != null);
  const hasElev = data.some((d) => d.elev != null);

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
          <XAxis dataKey="min" tick={{ fontSize: 10 }} unit="m" />
          <YAxis tick={{ fontSize: 10 }} />
          <Tooltip
            contentStyle={{
              fontSize: 12,
              borderRadius: 8,
              backgroundColor: "var(--card)",
              borderColor: "var(--border)",
            }}
          />
          {hasHr && (
            <Line
              type="monotone"
              dataKey="hr"
              name="FC (bpm)"
              stroke="#ef4444"
              dot={false}
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          )}
          {hasPower && (
            <Line
              type="monotone"
              dataKey="power"
              name="Puissance (W)"
              stroke="#10b981"
              dot={false}
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          )}
          {!hasPower && hasElev && (
            <Line
              type="monotone"
              dataKey="elev"
              name="Altitude (m)"
              stroke="#0ea5e9"
              dot={false}
              strokeWidth={1.5}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
