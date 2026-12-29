"use client";

import * as React from "react";
import { Cpu, PencilLine } from "lucide-react";
import type { AthleteHistoryCalibration } from "@/lib/training/plan-types";
import { cn } from "@/lib/utils";
import { PlanBuilderCard } from "./PlanBuilderCard";
import { PlanCreateForm } from "./PlanCreateForm";

export function PlansStudioClient({
  calibration,
}: {
  calibration: AthleteHistoryCalibration;
}) {
  const [mode, setMode] = React.useState<"builder" | "manual">("builder");

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-lg border border-border bg-card p-1 text-xs">
        <button
          type="button"
          onClick={() => setMode("builder")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors cursor-pointer",
            mode === "builder"
              ? "bg-primary/15 text-foreground font-medium"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Cpu className="h-3.5 w-3.5 text-primary" />
          Constructeur de plan
        </button>
        <button
          type="button"
          onClick={() => setMode("manual")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors cursor-pointer",
            mode === "manual"
              ? "bg-primary/15 text-foreground font-medium"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <PencilLine className="h-3.5 w-3.5" />
          Créer manuellement
        </button>
      </div>

      {mode === "builder" ? (
        <PlanBuilderCard calibration={calibration} />
      ) : (
        <PlanCreateForm />
      )}
    </div>
  );
}
