"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { addNutritionEntryAction } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";

type Mode = "direct_kcal" | "effort_carbs";

/**
 * Simplified Whoop-style quick calorie intake bar:
 * Manual entry is strictly by Calories (+ optional Effort Carbs for long sessions / races).
 */
export function QuickIntakeBar({
  date,
  toolbarExtra,
}: {
  date: string;
  toolbarExtra?: React.ReactNode;
}) {
  const [mode, setMode] = React.useState<Mode>("direct_kcal");
  const [label, setLabel] = React.useState("");
  const [kcal, setKcal] = React.useState("");
  const [effortG, setEffortG] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const defaultLabel =
      mode === "effort_carbs" ? "Glucides intra-effort" : "Repas";

    const res = await addNutritionEntryAction({
      date,
      label: label.trim() || defaultLabel,
      entryType: mode,
      source: "manual",
      proteinG: 0,
      carbsMealG: 0,
      carbsEffortG: mode === "effort_carbs" ? Number(effortG) || 0 : 0,
      fatG: 0,
      directKcal: mode === "direct_kcal" ? Number(kcal) || 0 : 0,
    });
    setSaving(false);
    showToast(res.ok ? "Apport ajouté" : res.message, res.ok ? "success" : "error");
    if (res.ok) {
      setLabel("");
      setKcal("");
      setEffortG("");
    }
  }

  return (
    <Card>
      <CardContent className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg bg-secondary p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode("direct_kcal")}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                mode === "direct_kcal" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Calories (kcal)
            </button>
            <button
              type="button"
              onClick={() => setMode("effort_carbs")}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                mode === "effort_carbs" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"
              }`}
            >
              Glucides effort (g)
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">{toolbarExtra}</div>
        </div>

        <form onSubmit={onSubmit} className="grid gap-2 grid-cols-1 sm:grid-cols-12 items-end">
          <div className="sm:col-span-6 space-y-1">
            <Label>Repas / libellé</Label>
            <Input
              placeholder={
                mode === "effort_carbs"
                  ? "ex. 2 gels + 500 ml boisson iso"
                  : "ex. Petit-déjeuner, Déjeuner..."
              }
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          {mode === "direct_kcal" ? (
            <div className="sm:col-span-4 space-y-1">
              <Label>Calories (kcal)</Label>
              <Input
                type="number"
                min="1"
                required
                placeholder="ex. 650"
                value={kcal}
                onChange={(e) => setKcal(e.target.value)}
              />
            </div>
          ) : (
            <div className="sm:col-span-4 space-y-1">
              <Label>Glucides effort (g)</Label>
              <Input
                type="number"
                min="1"
                required
                placeholder="ex. 60"
                value={effortG}
                onChange={(e) => setEffortG(e.target.value)}
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <Button type="submit" className="w-full" disabled={saving}>
              <Plus className="h-4 w-4" />
              Ajouter
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
