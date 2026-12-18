"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import type { RaceCatalogItem } from "@/lib/race/race-catalog";
import { SPORT_LABELS, SPORT_VALUES, type SportType } from "@/lib/schemas/settings";
import { createTrainingPlanAction } from "@/actions/plans";
import { addDays, todayIso } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function PlanCreateForm({
  selectedRace,
}: {
  selectedRace?: RaceCatalogItem | null;
}) {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [sport, setSport] = React.useState<SportType>("run");
  const [goalDate, setGoalDate] = React.useState(addDays(todayIso(), 56));
  const [distanceKm, setDistanceKm] = React.useState("");
  const [elevationGainM, setElevationGainM] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [setAsPrimaryGoal, setSetAsPrimaryGoal] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!selectedRace) return;
    setName(selectedRace.name);
    setSport(selectedRace.sport);
    setGoalDate(selectedRace.date);
    setDistanceKm(String(selectedRace.distanceKm));
    setElevationGainM(
      selectedRace.elevationGainM > 0 ? String(selectedRace.elevationGainM) : ""
    );
    setLocation(selectedRace.location);
  }, [selectedRace]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const res = await createTrainingPlanAction({
      name,
      sport,
      goalDate,
      distanceKm: distanceKm ? Number(distanceKm) : null,
      elevationGainM: elevationGainM ? Number(elevationGainM) : null,
      location: location.trim() || null,
      setAsPrimaryGoal,
    });
    setSaving(false);
    if (res.ok && res.id) {
      setName("");
      router.push(`/plans?id=${res.id}`);
      router.refresh();
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Nouveau plan manuel</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3 text-xs">
          <div className="grid gap-2.5 sm:grid-cols-12 items-end">
            <div className="sm:col-span-4 space-y-1">
              <Label>Nom du plan / course cible</Label>
              <Input
                placeholder="ex. Prépa Semi-Marathon Automne"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Discipline</Label>
              <NativeSelect
                value={sport}
                onChange={(e) => setSport(e.target.value as SportType)}
              >
                {SPORT_VALUES.map((s) => (
                  <option key={s} value={s}>
                    {SPORT_LABELS[s]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Date objectif</Label>
              <Input
                type="date"
                value={goalDate}
                onChange={(e) => setGoalDate(e.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <Label>Distance (km)</Label>
              <Input
                type="number"
                step="0.1"
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                placeholder="21.1"
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" size="sm" className="w-full" disabled={saving}>
                <Plus className="h-3.5 w-3.5" />
                Créer
              </Button>
            </div>
          </div>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={setAsPrimaryGoal}
              onChange={(e) => setSetAsPrimaryGoal(e.target.checked)}
              className="accent-primary"
            />
            Définir comme objectif principal (bandeau J-XX)
          </label>
        </form>
      </CardContent>
    </Card>
  );
}
