"use client";

import * as React from "react";
import { PencilLine, Sparkles } from "lucide-react";
import type { RaceCatalogItem } from "@/lib/race/race-catalog";
import { cn } from "@/lib/utils";
import { RaceSearchCard } from "./RaceSearchCard";
import { PlanAiGeneratorCard } from "./PlanAiGeneratorCard";
import { PlanCreateForm } from "./PlanCreateForm";

export function PlansStudioClient({
  initialRaces,
}: {
  initialRaces: RaceCatalogItem[];
}) {
  const [selectedRace, setSelectedRace] = React.useState<RaceCatalogItem | null>(null);
  const [mode, setMode] = React.useState<"ai" | "manual">("ai");

  return (
    <div className="space-y-4">
      <RaceSearchCard
        initialRaces={initialRaces}
        selectedRace={selectedRace}
        onSelectRace={setSelectedRace}
        onClearRace={() => setSelectedRace(null)}
      />

      <div className="inline-flex rounded-lg border border-border bg-card p-1 text-xs">
        <button
          type="button"
          onClick={() => setMode("ai")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors cursor-pointer",
            mode === "ai"
              ? "bg-primary/15 text-foreground font-medium"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#e2cc8c]" />
          Générer avec Gemini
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

      {mode === "ai" ? (
        <PlanAiGeneratorCard selectedRace={selectedRace} />
      ) : (
        <PlanCreateForm selectedRace={selectedRace} />
      )}
    </div>
  );
}
