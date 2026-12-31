"use client";

import type { CompareKpiRow } from "@/lib/physiology/workout-compare";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function CompareKpiTable({
  titleA,
  dateA,
  titleB,
  dateB,
  rows,
}: {
  titleA: string;
  dateA: string;
  titleB: string;
  dateB: string;
  rows: CompareKpiRow[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Comparatif KPIs (A vs B)</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border text-left text-[10.5px] uppercase tracking-wider text-muted-foreground">
              <th className="py-2 pr-3">Métrique</th>
              <th className="py-2 px-3 text-[#6d5ca6] dark:text-[#c4b5fd]">
                A · {titleA.slice(0, 24)} ({dateA})
              </th>
              <th className="py-2 px-3 text-[#2e7d5f] dark:text-[#80c4a8]">
                B · {titleB.slice(0, 24)} ({dateB})
              </th>
              <th className="py-2 pl-3 text-right">Écart (A − B)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60 tabular-nums">
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="py-2 pr-3 font-medium text-muted-foreground">{r.label}</td>
                <td className="py-2 px-3 font-bold">{r.valueA}</td>
                <td className="py-2 px-3 font-semibold">{r.valueB}</td>
                <td
                  className={`py-2 pl-3 text-right font-bold ${
                    r.tone === "good"
                      ? "text-[#2e7d5f] dark:text-[#80c4a8]"
                      : r.tone === "bad"
                        ? "text-[#df8492]"
                        : "text-muted-foreground"
                  }`}
                >
                  {r.deltaText}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
