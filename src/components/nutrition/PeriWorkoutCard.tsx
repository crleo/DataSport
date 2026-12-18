"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Droplets } from "lucide-react";
import type { PeriWorkoutPlan } from "@/lib/nutrition/peri-workout";
import { Card, CardContent } from "@/components/ui/card";

export function PeriWorkoutCard({ plan }: { plan: PeriWorkoutPlan }) {
  const [open, setOpen] = React.useState(false);

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer"
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm min-w-0 pr-2">
          <Droplets className="h-4 w-4 text-[#c4b5fd] shrink-0" />
          <span className="font-semibold">Protocole péri-entraînement</span>
          {plan.hasTraining ? (
            <span className="text-xs text-muted-foreground">
              {plan.totalDurationMin} min · Intra {plan.intraCarbsGPerHour} g/h · Post {plan.postProteinG}g P
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Journée repos</span>
          )}
        </div>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {open && (
        <CardContent className="pt-0 border-t border-border space-y-2.5 text-xs">
          {plan.hasTraining && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-3">
              <div className="rounded-lg bg-secondary/50 p-2.5">
                <p className="text-muted-foreground">Pré (1h30–2h avant)</p>
                <p className="font-semibold text-sm">{plan.preCarbsG} g glucides</p>
              </div>
              <div className="rounded-lg bg-secondary/50 p-2.5">
                <p className="text-muted-foreground">Intra-effort</p>
                <p className="font-semibold text-sm">
                  {plan.intraCarbsGPerHour} g/h ({plan.intraTotalCarbsG} g)
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {plan.hydrationMlPerHour} ml/h
                </p>
              </div>
              <div className="rounded-lg bg-secondary/50 p-2.5">
                <p className="text-muted-foreground">Post (&lt; 60 min)</p>
                <p className="font-semibold text-sm">
                  {plan.postCarbsG} g G · {plan.postProteinG} g P
                </p>
              </div>
            </div>
          )}
          <p className="text-muted-foreground pt-1">{plan.advice}</p>
        </CardContent>
      )}
    </Card>
  );
}
