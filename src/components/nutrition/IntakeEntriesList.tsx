"use client";

import * as React from "react";
import { Star, Trash2 } from "lucide-react";
import type { NutritionEntryRow } from "@/db/schema";
import { addFavoriteAction, deleteNutritionEntryAction } from "@/actions/nutrition";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function entryKcal(e: NutritionEntryRow): number {
  return Math.round(
    4 * e.proteinG + 4 * e.carbsMealG + 4 * e.carbsEffortG + 9 * e.fatG + e.directKcal
  );
}

export function IntakeEntriesList({ entries }: { entries: NutritionEntryRow[] }) {
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function onDelete(id: string) {
    setBusyId(id);
    await deleteNutritionEntryAction(id);
    setBusyId(null);
  }

  async function onStar(e: NutritionEntryRow) {
    setBusyId(e.id);
    await addFavoriteAction({
      name: e.label,
      entryType: e.entryType,
      proteinG: e.proteinG,
      carbsMealG: e.carbsMealG,
      carbsEffortG: e.carbsEffortG,
      fatG: e.fatG,
      directKcal: e.directKcal,
    });
    setBusyId(null);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Repas du jour ({entries.length})</CardTitle>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Aucun repas saisi. Ajoutez un apport en calories, un favori ou une analyse Photo/Composition IA.
          </p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {entries.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-2 py-2.5">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium truncate">{e.label}</span>
                    {e.source === "ai_photo" && <Badge variant="secondary">Photo IA</Badge>}
                    {e.source === "ai_text" && <Badge variant="secondary">Compo IA</Badge>}
                    {e.entryType === "effort_carbs" && <Badge variant="warning">Effort</Badge>}
                  </div>
                  {e.compositionNote && (
                    <p className="text-[11px] text-muted-foreground leading-snug">
                      {e.compositionNote}
                    </p>
                  )}
                  {e.entryType === "macros" && (
                    <p className="text-[11px] text-muted-foreground">
                      TEF affiné · P {Math.round(e.proteinG)}g · G {Math.round(e.carbsMealG)}g · L {Math.round(e.fatG)}g
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="font-semibold tabular-nums mr-1">{entryKcal(e)} kcal</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={busyId === e.id}
                    onClick={() => void onStar(e)}
                    title="Enregistrer en favori"
                  >
                    <Star className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={busyId === e.id}
                    onClick={() => void onDelete(e.id)}
                    title="Supprimer"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
