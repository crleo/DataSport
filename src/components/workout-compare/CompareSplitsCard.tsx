"use client";

import type { WorkoutLapData } from "@/lib/schemas/workout";
import type { SportType } from "@/lib/schemas/settings";
import { formatPace } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function CompareSplitsCard({
  splitsA,
  splitsB,
  sport,
}: {
  splitsA: WorkoutLapData[];
  splitsB: WorkoutLapData[];
  sport: SportType;
}) {
  const maxLen = Math.max(splitsA.length, splitsB.length);
  if (maxLen === 0) return null;

  const isRun = sport === "run";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Comparatif splits km par km</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-xs tabular-nums">
          <thead>
            <tr className="border-b border-border text-left text-[10.5px] uppercase tracking-wider text-muted-foreground">
              <th className="py-1.5 pr-2">Km</th>
              <th className="py-1.5 px-2 text-[#6d5ca6] dark:text-[#c4b5fd]">
                A ({isRun ? "Allure" : "Puiss."})
              </th>
              <th className="py-1.5 px-2 text-[#2e7d5f] dark:text-[#80c4a8]">
                B ({isRun ? "Allure" : "Puiss."})
              </th>
              <th className="py-1.5 px-2">FC A / B</th>
              <th className="py-1.5 pl-2 text-right">Delta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/50">
            {Array.from({ length: maxLen }, (_, idx) => {
              const a = splitsA[idx];
              const b = splitsB[idx];
              const valA = isRun ? a?.avgPaceSecKm : a?.avgPowerW;
              const valB = isRun ? b?.avgPaceSecKm : b?.avgPowerW;
              const diff = valA != null && valB != null ? Math.round(valA - valB) : null;
              const good = diff != null ? (isRun ? diff < 0 : diff > 0) : false;

              return (
                <tr key={idx}>
                  <td className="py-1.5 pr-2 font-bold text-muted-foreground">#{idx + 1}</td>
                  <td className="py-1.5 px-2 font-semibold">
                    {valA != null ? (isRun ? formatPace(valA) : `${Math.round(valA)} W`) : "—"}
                  </td>
                  <td className="py-1.5 px-2">
                    {valB != null ? (isRun ? formatPace(valB) : `${Math.round(valB)} W`) : "—"}
                  </td>
                  <td className="py-1.5 px-2 text-muted-foreground">
                    {a?.avgHr ? Math.round(a.avgHr) : "—"} / {b?.avgHr ? Math.round(b.avgHr) : "—"}
                  </td>
                  <td
                    className={`py-1.5 pl-2 text-right font-bold ${
                      diff == null || diff === 0
                        ? "text-muted-foreground"
                        : good
                          ? "text-[#2e7d5f] dark:text-[#80c4a8]"
                          : "text-[#df8492]"
                    }`}
                  >
                    {diff == null
                      ? "—"
                      : `${diff > 0 ? "+" : ""}${diff}${isRun ? "s" : "W"}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
