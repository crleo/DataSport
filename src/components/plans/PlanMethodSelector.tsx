"use client";

import * as React from "react";
import {
  TRAINING_METHOD_DESCRIPTIONS,
  TRAINING_METHOD_LABELS,
  VOLUME_FOCUS_LABELS,
  type TrainingMethod,
  type VolumeFocus,
} from "@/lib/training/plan-types";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/input";

const METHODS: TrainingMethod[] = ["polarized", "pyramidal", "double_threshold"];
const FOCUSES: VolumeFocus[] = ["balanced", "run", "bike", "swim"];

export function PlanMethodSelector({
  method,
  allowDoubleDay,
  volumeFocus,
  showVolumeFocus,
  onChangeMethod,
  onChangeAllowDoubleDay,
  onChangeVolumeFocus,
}: {
  method: TrainingMethod;
  allowDoubleDay: boolean;
  volumeFocus: VolumeFocus;
  showVolumeFocus: boolean;
  onChangeMethod: (m: TrainingMethod) => void;
  onChangeAllowDoubleDay: (v: boolean) => void;
  onChangeVolumeFocus: (f: VolumeFocus) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>Méthodologie d&apos;entraînement</Label>
        <div className="grid gap-2 sm:grid-cols-3">
          {METHODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeMethod(m)}
              className={cn(
                "rounded-xl border p-2.5 text-left transition-colors cursor-pointer space-y-1",
                method === m
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-secondary/20 text-muted-foreground hover:text-foreground"
              )}
            >
              <p className="text-xs font-semibold text-foreground">
                {TRAINING_METHOD_LABELS[m]}
              </p>
              <p className="text-[11px] leading-snug line-clamp-3">
                {TRAINING_METHOD_DESCRIPTIONS[m]}
              </p>
            </button>
          ))}
        </div>

        {method === "double_threshold" && (
          <label className="inline-flex items-center gap-2 pt-1 text-[11px] text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={allowDoubleDay}
              onChange={(e) => onChangeAllowDoubleDay(e.target.checked)}
              className="accent-primary"
            />
            Activer la journée bi-quotidienne norvégienne (Matin LT1 + Soir LT2) sur les semaines de charge
          </label>
        )}
      </div>

      {showVolumeFocus && (
        <div className="space-y-1.5">
          <Label>Répartition du volume (Focus)</Label>
          <div className="flex flex-wrap gap-1.5">
            {FOCUSES.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onChangeVolumeFocus(f)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
                  volumeFocus === f
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {VOLUME_FOCUS_LABELS[f]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
