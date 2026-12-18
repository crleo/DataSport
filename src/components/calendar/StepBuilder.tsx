"use client";

import * as React from "react";
import { Plus, Repeat, Trash2 } from "lucide-react";
import type { LeafWorkoutStep, WorkoutStep, ZoneKey } from "@/lib/schemas/workout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

function LeafRow({
  step,
  onChange,
  onRemove,
}: {
  step: LeafWorkoutStep;
  onChange: (next: LeafWorkoutStep) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 items-center">
      <NativeSelect
        className="col-span-3 sm:col-span-3 h-9 sm:h-8 text-base sm:text-xs"
        value={step.type}
        onChange={(e) =>
          onChange({ ...step, type: e.target.value as LeafWorkoutStep["type"] })
        }
      >
        <option value="warmup">Échauff.</option>
        <option value="active">Actif</option>
        <option value="recovery">Récup</option>
        <option value="cooldown">Retour calme</option>
      </NativeSelect>
      <Input
        className="col-span-2 sm:col-span-3 h-9 sm:h-8 text-base sm:text-xs"
        type="number"
        min="1"
        placeholder="Min"
        value={step.durationSec ? Math.round(step.durationSec / 60) : ""}
        onChange={(e) =>
          onChange({
            ...step,
            durationSec: e.target.value ? Number(e.target.value) * 60 : undefined,
          })
        }
      />
      <NativeSelect
        className="col-span-1 sm:col-span-2 h-9 sm:h-8 px-1.5 sm:px-3 text-base sm:text-xs"
        value={step.targetZone}
        onChange={(e) =>
          onChange({ ...step, targetZone: e.target.value as ZoneKey })
        }
      >
        <option value="Z1">Z1</option>
        <option value="Z2">Z2</option>
        <option value="Z3">Z3</option>
      </NativeSelect>
      <Input
        className="col-span-5 sm:col-span-3 h-9 sm:h-8 text-base sm:text-xs"
        placeholder="Libellé"
        value={step.label ?? ""}
        onChange={(e) => onChange({ ...step, label: e.target.value || undefined })}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="col-span-1 h-9 w-9 sm:h-8 sm:w-8 justify-self-end"
        onClick={onRemove}
        aria-label="Retirer bloc"
      >
        <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
    </div>
  );
}

export function StepBuilder({
  steps,
  onChange,
}: {
  steps: WorkoutStep[];
  onChange: (next: WorkoutStep[]) => void;
}) {
  function addLeaf() {
    onChange([...steps, { type: "active", durationSec: 600, targetZone: "Z1" }]);
  }

  function addRepeat() {
    onChange([
      ...steps,
      {
        type: "repeat",
        repeats: 4,
        steps: [
          { type: "active", durationSec: 240, targetZone: "Z3", label: "Fractionné" },
          { type: "recovery", durationSec: 120, targetZone: "Z1", label: "Récup" },
        ],
      },
    ]);
  }

  function updateAt(idx: number, next: WorkoutStep) {
    onChange(steps.map((s, i) => (i === idx ? next : s)));
  }

  function removeAt(idx: number) {
    onChange(steps.filter((_, i) => i !== idx));
  }

  return (
    <div className="space-y-2 rounded-lg border border-border p-3 bg-secondary/25">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold">Structure</span>
        <div className="flex gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={addLeaf}>
            <Plus className="h-3.5 w-3.5" />
            Bloc
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={addRepeat}>
            <Repeat className="h-3.5 w-3.5" />
            Répétition
          </Button>
        </div>
      </div>

      {steps.length > 0 && (
        <div className="space-y-2">
          {steps.map((step, idx) =>
            step.type === "repeat" ? (
              <div
                key={idx}
                className="rounded-md border border-primary/30 bg-card p-2 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    <Repeat className="h-3.5 w-3.5 text-primary" />
                    <Input
                      type="number"
                      min="2"
                      max="50"
                      className="h-8 sm:h-7 w-16 text-base sm:text-xs"
                      value={step.repeats}
                      onChange={(e) =>
                        updateAt(idx, {
                          ...step,
                          repeats: Math.max(2, Number(e.target.value) || 2),
                        })
                      }
                    />
                    <span>× série</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeAt(idx)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="pl-2 space-y-1.5 border-l-2 border-primary/30">
                  {step.steps.map((sub, subIdx) => (
                    <LeafRow
                      key={subIdx}
                      step={sub}
                      onChange={(nextSub) =>
                        updateAt(idx, {
                          ...step,
                          steps: step.steps.map((s, j) => (j === subIdx ? nextSub : s)),
                        })
                      }
                      onRemove={() => {
                        if (step.steps.length <= 1) removeAt(idx);
                        else
                          updateAt(idx, {
                            ...step,
                            steps: step.steps.filter((_, j) => j !== subIdx),
                          });
                      }}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <LeafRow
                key={idx}
                step={step}
                onChange={(next) => updateAt(idx, next)}
                onRemove={() => removeAt(idx)}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}
