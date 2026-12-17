"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { SPORT_LABELS, SPORT_VALUES, type SportType } from "@/lib/schemas/settings";
import { createTrainingPlanAction } from "@/actions/plans";
import { addDays, todayIso } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function PlanCreateForm() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [sport, setSport] = React.useState<SportType>("run");
  const [goalDate, setGoalDate] = React.useState(addDays(todayIso(), 56));
  const [saving, setSaving] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const res = await createTrainingPlanAction({ name, sport, goalDate });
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
        <CardTitle>Nouveau plan de préparation</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="grid gap-2.5 sm:grid-cols-12 items-end text-xs">
          <div className="sm:col-span-5 space-y-1">
            <Label>Nom du plan / course cible</Label>
            <Input
              placeholder="ex. Prépa Semi-Marathon Automne"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <Label>Discipline</Label>
            <NativeSelect value={sport} onChange={(e) => setSport(e.target.value as SportType)}>
              {SPORT_VALUES.map((s) => (
                <option key={s} value={s}>{SPORT_LABELS[s]}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label>Date objectif</Label>
            <Input type="date" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} required />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" size="sm" className="w-full" disabled={saving}>
              <Plus className="h-3.5 w-3.5" />
              Créer
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
