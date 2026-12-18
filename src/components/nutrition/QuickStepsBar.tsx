"use client";

import * as React from "react";
import { Check, Footprints } from "lucide-react";
import { updateDailyRawStepsAction } from "@/actions/nutrition";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";

export function QuickStepsBar({
  date,
  rawSteps,
  netSteps,
  deductedSportSteps,
}: {
  date: string;
  rawSteps: number;
  netSteps: number;
  deductedSportSteps: number;
}) {
  const [steps, setSteps] = React.useState(String(rawSteps));
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setSteps(String(rawSteps));
  }, [rawSteps, date]);

  async function save(nextVal: number) {
    setSaving(true);
    const clean = Math.max(0, Math.round(nextVal));
    setSteps(String(clean));
    const res = await updateDailyRawStepsAction(date, clean);
    setSaving(false);
    showToast(res.ok ? `Pas enregistrés (${clean.toLocaleString("fr-FR")})` : res.message, res.ok ? "success" : "error");
  }

  return (
    <Card>
      <CardContent className="p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-[#c4b5fd]/15 text-[#6d5ca6] dark:text-[#c4b5fd] flex items-center justify-center shrink-0">
            <Footprints className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="font-semibold">Pas du jour</p>
            <p className="text-[11px] text-muted-foreground tabular-nums truncate">
              {netSteps.toLocaleString("fr-FR")} nets
              {deductedSportSteps > 0 ? ` (−${deductedSportSteps.toLocaleString("fr-FR")} sport)` : ""}
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save(Number(steps) || 0);
          }}
          className="flex flex-wrap items-center gap-1.5"
        >
          <Input
            type="number"
            inputMode="numeric"
            min="0"
            className="w-28 h-8"
            value={steps}
            onChange={(e) => setSteps(e.target.value)}
            aria-label="Pas bruts"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 px-2 text-[11px]"
            disabled={saving}
            onClick={() => void save((Number(steps) || 0) + 1000)}
          >
            +1k
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 px-2 text-[11px]"
            disabled={saving}
            onClick={() => void save((Number(steps) || 0) + 2500)}
          >
            +2,5k
          </Button>
          <Button type="submit" size="sm" className="h-8 px-2.5" disabled={saving}>
            <Check className="h-3.5 w-3.5" />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
