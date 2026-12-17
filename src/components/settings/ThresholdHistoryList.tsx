"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { deleteThresholdHistoryAction } from "@/actions/settings";
import type { ThresholdHistoryRow } from "@/db/schema";
import { formatPace, formatSwimPace } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ThresholdHistoryList({
  history,
}: {
  history: ThresholdHistoryRow[];
}) {
  const [busyId, setBusyId] = React.useState<number | null>(null);

  async function onDelete(id: number) {
    setBusyId(id);
    await deleteThresholdHistoryAction(id);
    setBusyId(null);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Historique des seuils ({history.length})</CardTitle>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Aucun snapshot enregistré. Enregistrez vos seuils ci-dessus pour
            démarrer l&apos;historique analytique.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Course LT1 / LT2</th>
                  <th className="py-2 pr-3">Vélo LT1 / FTP</th>
                  <th className="py-2 pr-3">CSS</th>
                  <th className="py-2 pr-3">Note</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id} className="border-b border-border/60">
                    <td className="py-2 pr-3 font-medium whitespace-nowrap">
                      {row.effectiveDate}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {formatPace(row.runLt1PaceSec)} · {formatPace(row.runLt2PaceSec)} ({row.runLt1Hr}/{row.runLt2Hr} bpm)
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {row.bikeLt1Watts}W / {row.bikeLt2Watts}W
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {formatSwimPace(row.swimCssSec100m)}
                    </td>
                    <td className="py-2 pr-3 text-muted-foreground max-w-[180px] truncate">
                      {row.note ?? "—"}
                    </td>
                    <td className="py-2 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={busyId === row.id}
                        onClick={() => void onDelete(row.id)}
                        aria-label="Supprimer snapshot"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
