"use client";

import * as React from "react";
import { Gauge } from "lucide-react";
import { setWorkoutRpeAction } from "@/actions/workouts";
import { showToast } from "@/components/ui/toast";

function rpeTone(n: number): string {
  if (n <= 4) return "hover:bg-[#80c4a8]/25 hover:border-[#80c4a8]/50 hover:text-[#2a7b5c] dark:hover:text-[#80c4a8]";
  if (n <= 7) return "hover:bg-[#ebe0a8]/25 hover:border-[#ebe0a8]/50 hover:text-[#8a6d1f] dark:hover:text-[#ebe0a8]";
  return "hover:bg-[#df8492]/25 hover:border-[#df8492]/50 hover:text-[#a63d4f] dark:hover:text-[#df8492]";
}

export function QuickRpeBar({
  workoutId,
  initialRpe,
}: {
  workoutId: string;
  initialRpe: number | null;
}) {
  const [savedRpe, setSavedRpe] = React.useState<number | null>(initialRpe);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setSavedRpe(initialRpe);
  }, [workoutId, initialRpe]);

  if (savedRpe != null) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-[#80c4a8]/30 bg-[#80c4a8]/10 px-3 py-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#2a7b5c] dark:text-[#80c4a8]">
          <Gauge className="h-3.5 w-3.5" />
          RPE enregistré : {savedRpe}/10
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSavedRpe(null);
          }}
          className="text-[10.5px] text-muted-foreground hover:text-foreground underline cursor-pointer"
        >
          Modifier
        </button>
      </div>
    );
  }

  async function pick(n: number, e: React.MouseEvent) {
    e.stopPropagation();
    if (saving) return;
    setSaving(true);
    setSavedRpe(n);
    const res = await setWorkoutRpeAction(workoutId, n);
    setSaving(false);
    if (!res.ok) setSavedRpe(null);
    showToast(res.message, res.ok ? "success" : "error");
  }

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="rounded-xl border border-[#ebe0a8]/35 bg-[#ebe0a8]/10 px-3 py-2 space-y-1.5"
    >
      <div className="flex items-center justify-between text-[10.5px]">
        <span className="inline-flex items-center gap-1 font-semibold text-[#8a6d1f] dark:text-[#ebe0a8]">
          <Gauge className="h-3 w-3" />
          RPE manquant — noter en 1 tap
        </span>
        <span className="text-muted-foreground">1 facile · 10 max</span>
      </div>
      <div className="grid grid-cols-10 gap-1">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <button
            key={n}
            type="button"
            disabled={saving}
            onClick={(e) => void pick(n, e)}
            className={`tactile h-7 rounded-lg border border-border/80 bg-card text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${rpeTone(n)}`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
