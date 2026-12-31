"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
import {
  deleteInjuryLogAction,
  updateInjuryStatusAction,
} from "@/actions/wellness";
import type { InjuryLogRow } from "@/db/schema";
import {
  BODY_PART_LABELS,
  INJURY_SIDE_LABELS,
  INJURY_STATUS_LABELS,
  type InjuryStatus,
} from "@/lib/schemas/injury";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { showToast } from "@/components/ui/toast";

const STATUS_BADGE: Record<InjuryStatus, string> = {
  active: "border-[#df8492]/50 bg-[#df8492]/15 text-[#df8492]",
  monitoring: "border-[#ebe0a8]/50 bg-[#ebe0a8]/15 text-[#8a6d1f] dark:text-[#ebe0a8]",
  resolved: "border-[#80c4a8]/50 bg-[#80c4a8]/15 text-[#2e7d5f] dark:text-[#80c4a8]",
};

export function InjuryTimelineCard({
  initialInjuries,
}: {
  initialInjuries: InjuryLogRow[];
}) {
  const [items, setItems] = React.useState(initialInjuries);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  React.useEffect(() => {
    setItems(initialInjuries);
  }, [initialInjuries]);

  async function toggleStatus(item: InjuryLogRow) {
    const next: InjuryStatus = item.status === "resolved" ? "active" : "resolved";
    setBusyId(item.id);
    const res = await updateInjuryStatusAction(item.id, next);
    setBusyId(null);
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) {
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, status: next } : x))
      );
    }
  }

  async function handleDelete(id: string) {
    setBusyId(id);
    const res = await deleteInjuryLogAction(id);
    setBusyId(null);
    showToast(res.message, res.ok ? "success" : "error");
    if (res.ok) setItems((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="inline-flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-[#df8492]" />
          Journal Douleurs &amp; Blessures
        </CardTitle>
        <Badge variant="outline">
          {items.filter((i) => i.status !== "resolved").length} active(s)
        </Badge>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">
            Aucune douleur déclarée. Ajoute une gêne depuis le Check-in matinal sur l&apos;Accueil — elle sera automatiquement transmise au Coach IA.
          </p>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-secondary/25 px-3 py-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold">
                      {BODY_PART_LABELS[item.bodyPart]} · {INJURY_SIDE_LABELS[item.side]}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[item.status]}`}
                    >
                      {INJURY_STATUS_LABELS[item.status]}
                    </span>
                    <Badge variant="secondary" className="text-[10px]">
                      {item.severity}/5
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Signalée le {item.date}
                    {item.resolvedDate ? ` · Résolue le ${item.resolvedDate}` : ""}
                    {item.notes ? ` — ${item.notes}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === item.id}
                    onClick={() => void toggleStatus(item)}
                    className="h-7 text-[11px]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.status === "resolved" ? "Réactiver" : "Résolue"}
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={busyId === item.id}
                    onClick={() => void handleDelete(item.id)}
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    aria-label="Supprimer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
