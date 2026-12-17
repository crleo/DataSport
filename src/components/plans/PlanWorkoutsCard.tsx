"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PlanBlockRow, PlanWorkoutRow } from "@/db/schema";
import { SPORT_LABELS, SPORT_VALUES, type SportType } from "@/lib/schemas/settings";
import { addPlanWorkoutAction, deletePlanWorkoutAction } from "@/actions/plans";
import { addDays } from "@/lib/date";
import { formatDuration } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function PlanWorkoutsCard({
  planId,
  defaultSport,
  blocks,
  planWorkouts,
  today,
  onStatus,
}: {
  planId: string;
  defaultSport: SportType;
  blocks: PlanBlockRow[];
  planWorkouts: PlanWorkoutRow[];
  today: string;
  onStatus: (msg: string) => void;
}) {
  const [wDate, setWDate] = React.useState(addDays(today, 1));
  const [wSport, setWSport] = React.useState<SportType>(defaultSport);
  const [wTitle, setWTitle] = React.useState("");
  const [wMin, setWMin] = React.useState("60");
  const [wTss, setWTss] = React.useState("60");
  const [wBlockId, setWBlockId] = React.useState(blocks[0]?.id ?? "");

  async function onAddWorkout(e: React.FormEvent) {
    e.preventDefault();
    if (!wTitle.trim()) return;
    const res = await addPlanWorkoutAction({
      planId,
      blockId: wBlockId || null,
      date: wDate,
      sport: wSport,
      title: wTitle,
      plannedDurationMin: Number(wMin) || 45,
      plannedTss: Number(wTss) || 50,
    });
    if (res.ok) setWTitle("");
    onStatus(res.message);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Séances du plan (modèle unifié WorkoutStep[])</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <form onSubmit={onAddWorkout} className="grid gap-2 sm:grid-cols-12 items-end">
          <div className="sm:col-span-2 space-y-1">
            <Label>Date</Label>
            <Input type="date" value={wDate} onChange={(e) => setWDate(e.target.value)} required />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label>Sport</Label>
            <NativeSelect value={wSport} onChange={(e) => setWSport(e.target.value as SportType)}>
              {SPORT_VALUES.map((s) => (
                <option key={s} value={s}>{SPORT_LABELS[s]}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="sm:col-span-3 space-y-1">
            <Label>Titre séance</Label>
            <Input
              placeholder="ex. Seuil 3×10 min Z2"
              value={wTitle}
              onChange={(e) => setWTitle(e.target.value)}
              required
            />
          </div>
          <div className="sm:col-span-1 space-y-1">
            <Label>Min</Label>
            <Input type="number" value={wMin} onChange={(e) => setWMin(e.target.value)} />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label>Bloc</Label>
            <NativeSelect value={wBlockId} onChange={(e) => setWBlockId(e.target.value)}>
              <option value="">—</option>
              {blocks.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="sm:col-span-2 flex gap-1">
            <Input
              className="w-16"
              type="number"
              value={wTss}
              onChange={(e) => setWTss(e.target.value)}
              title="TSS"
            />
            <Button type="submit" size="sm" className="flex-1">
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        </form>

        <ul className="divide-y divide-border">
          {planWorkouts.map((pw) => (
            <li key={pw.id} className="flex items-center justify-between py-2 gap-2">
              <div>
                <span className="font-mono text-[11px] text-muted-foreground mr-2">
                  {pw.date}
                </span>
                <span className="font-medium">{pw.title}</span>
                <span className="text-muted-foreground ml-2">
                  {formatDuration(pw.plannedDurationSec)} · {Math.round(pw.plannedTss ?? 0)} TSS
                </span>
                {pw.pushedWorkoutId && (
                  <Badge variant="success" className="ml-2">
                    Calendrier
                  </Badge>
                )}
              </div>
              <button
                type="button"
                onClick={() => void deletePlanWorkoutAction(pw.id)}
                className="text-muted-foreground hover:text-destructive cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
