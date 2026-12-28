"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { recomputeHistoricalAnalyticsAction } from "@/actions/workouts";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";

export function RecomputeAnalyticsButton({
  outdatedCount,
}: {
  outdatedCount: number;
}) {
  const [busy, setBusy] = React.useState(false);

  async function onRecompute() {
    setBusy(true);
    const res = await recomputeHistoricalAnalyticsAction();
    setBusy(false);
    showToast(res.message, res.ok ? "success" : "error");
  }

  return (
    <Button
      type="button"
      size="sm"
      variant={outdatedCount > 0 ? "secondary" : "outline"}
      disabled={busy}
      onClick={() => void onRecompute()}
      className="text-xs"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
      {busy
        ? "Recalcul..."
        : outdatedCount > 0
          ? `Analyser l'historique (${outdatedCount})`
          : "Recalculer l'historique"}
    </Button>
  );
}
