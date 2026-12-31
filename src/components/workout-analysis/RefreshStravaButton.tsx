"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { refreshStravaWorkoutAction } from "@/actions/workouts";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";

export function RefreshStravaButton({ workoutId }: { workoutId: string }) {
  const [loading, setLoading] = React.useState(false);

  async function onRefresh() {
    if (loading) return;
    setLoading(true);
    const res = await refreshStravaWorkoutAction(workoutId);
    setLoading(false);
    showToast(res.message, res.ok ? "success" : "error");
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={loading}
      onClick={() => void onRefresh()}
    >
      <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
      {loading ? "Sync…" : "Laps & GPS Strava"}
    </Button>
  );
}
