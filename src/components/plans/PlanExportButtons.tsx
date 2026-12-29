"use client";

import * as React from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import type { RichPlanDraft } from "@/lib/training/plan-types";
import { Button } from "@/components/ui/button";

async function downloadExport(
  endpoint: string,
  payload: { planId?: string; draft?: RichPlanDraft },
  fallbackName: string
) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => null);
    throw new Error(err?.message ?? "Échec de l'export.");
  }
  const blob = await res.blob();
  const cd = res.headers.get("Content-Disposition") ?? "";
  const match = cd.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? fallbackName;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function PlanExportButtons({
  planId,
  draft,
}: {
  planId?: string;
  draft?: RichPlanDraft;
}) {
  const [busy, setBusy] = React.useState<"pdf" | "xlsx" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function trigger(kind: "pdf" | "xlsx") {
    setBusy(kind);
    setError(null);
    try {
      await downloadExport(
        `/api/plans/export/${kind}`,
        planId ? { planId } : { draft },
        `plan-entrainement.${kind}`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur d'export.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={busy !== null}
        onClick={() => void trigger("pdf")}
      >
        <FileText className="h-3.5 w-3.5 text-rose-500" />
        {busy === "pdf" ? "PDF..." : "PDF"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={busy !== null}
        onClick={() => void trigger("xlsx")}
      >
        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
        {busy === "xlsx" ? "Excel..." : "Excel (.xlsx)"}
      </Button>
      {error && <span className="text-[11px] text-destructive">{error}</span>}
    </div>
  );
}
