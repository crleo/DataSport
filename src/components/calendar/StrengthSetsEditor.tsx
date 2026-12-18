"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import type { StrengthSet } from "@/lib/schemas/workout";
import { computeStrengthSummary } from "@/lib/physiology/metrics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function StrengthSetsEditor({
  sets,
  onChange,
}: {
  sets: StrengthSet[];
  onChange: (next: StrengthSet[]) => void;
}) {
  const summary = computeStrengthSummary(sets);

  function addSet() {
    onChange([
      ...sets,
      { exercise: "", region: "lower", sets: 3, reps: 8, loadKg: 40 },
    ]);
  }

  function updateAt(idx: number, patch: Partial<StrengthSet>) {
    onChange(sets.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }

  return (
    <div className="space-y-2 rounded-lg border border-border p-3 bg-secondary/25">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs">
          <span className="font-semibold">Exercices Muscu / Mobilité</span>
          {summary.tonnageKg > 0 && (
            <span className="ml-2 text-muted-foreground">
              Tonnage : <strong>{Math.round(summary.tonnageKg)} kg</strong> ({summary.heavySets} séries lourdes)
            </span>
          )}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={addSet}>
          <Plus className="h-3.5 w-3.5" />
          Exercice
        </Button>
      </div>

      {sets.map((s, idx) => (
        <div key={idx} className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 items-center">
          <Input
            className="col-span-4 sm:col-span-4 h-9 sm:h-8 text-base sm:text-xs"
            placeholder="Exercice (ex. Squat)"
            value={s.exercise}
            onChange={(e) => updateAt(idx, { exercise: e.target.value })}
          />
          <NativeSelect
            className="col-span-2 sm:col-span-2 h-9 sm:h-8 text-base sm:text-xs"
            value={s.region}
            onChange={(e) =>
              updateAt(idx, { region: e.target.value as StrengthSet["region"] })
            }
          >
            <option value="lower">Bas</option>
            <option value="upper">Haut</option>
            <option value="core">Gainage</option>
            <option value="full">Complet</option>
            <option value="mobility">Mobilité</option>
          </NativeSelect>
          <Input
            className="col-span-1 sm:col-span-1 h-9 sm:h-8 text-base sm:text-xs px-1.5"
            type="number"
            min="1"
            title="Séries"
            placeholder="Sér"
            value={s.sets}
            onChange={(e) => updateAt(idx, { sets: Number(e.target.value) || 1 })}
          />
          <Input
            className="col-span-2 sm:col-span-2 h-9 sm:h-8 text-base sm:text-xs px-1.5"
            type="number"
            min="1"
            title="Répétitions"
            placeholder="Reps"
            value={s.reps}
            onChange={(e) => updateAt(idx, { reps: Number(e.target.value) || 1 })}
          />
          <Input
            className="col-span-2 sm:col-span-2 h-9 sm:h-8 text-base sm:text-xs px-1.5"
            type="number"
            min="0"
            step="2.5"
            title="Charge (kg)"
            placeholder="kg"
            value={s.loadKg}
            onChange={(e) => updateAt(idx, { loadKg: Number(e.target.value) || 0 })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="col-span-1 h-9 w-9 sm:h-8 sm:w-8 justify-self-end"
            onClick={() => onChange(sets.filter((_, i) => i !== idx))}
            aria-label="Supprimer exercice"
          >
            <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
          </Button>
        </div>
      ))}
    </div>
  );
}
