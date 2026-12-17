"use client";

import * as React from "react";
import { Plus, Star, Trash2 } from "lucide-react";
import type { NutritionFavoriteRow } from "@/db/schema";
import { applyFavoriteToDateAction, deleteFavoriteAction } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function FavoritesSheet({
  date,
  favorites,
}: {
  date: string;
  favorites: NutritionFavoriteRow[];
}) {
  const [open, setOpen] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function onApply(id: string) {
    setBusyId(id);
    await applyFavoriteToDateAction(id, date);
    setBusyId(null);
    setOpen(false);
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <Star className="h-3.5 w-3.5 text-amber-500" />
          Favoris ({favorites.length})
        </Button>
      </SheetTrigger>
      <SheetContent className="space-y-3">
        <SheetTitle>Repas favoris (ajout 1 clic)</SheetTitle>
        {favorites.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Aucun favori. Cliquez sur l&apos;étoile d&apos;un repas du journal pour l&apos;enregistrer ici.
          </p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {favorites.map((fav) => {
              const kcal = Math.round(
                4 * fav.proteinG +
                  4 * fav.carbsMealG +
                  4 * fav.carbsEffortG +
                  9 * fav.fatG +
                  fav.directKcal
              );
              return (
                <li key={fav.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium">{fav.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {kcal} kcal
                      {fav.entryType === "macros"
                        ? ` · P ${fav.proteinG}g G ${fav.carbsMealG}g L ${fav.fatG}g`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === fav.id}
                      onClick={() => void onApply(fav.id)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Ajouter
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => void deleteFavoriteAction(fav.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
}
