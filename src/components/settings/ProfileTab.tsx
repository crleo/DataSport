"use client";

import * as React from "react";
import { saveProfileAction } from "@/actions/settings";
import type { AthleteProfileRow } from "@/db/schema";
import { SPORT_LABELS, SPORT_VALUES } from "@/lib/schemas/settings";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export function ProfileTab({ profile }: { profile: AthleteProfileRow }) {
  const [birthDate, setBirthDate] = React.useState(profile.birthDate);
  const [sex, setSex] = React.useState<"M" | "F">(profile.sex);
  const [heightCm, setHeightCm] = React.useState(String(profile.heightCm));
  const [weightKg, setWeightKg] = React.useState(String(profile.weightKg));
  const [goalName, setGoalName] = React.useState(profile.goalName ?? "");
  const [goalDate, setGoalDate] = React.useState(profile.goalDate ?? "");
  const [goalSport, setGoalSport] = React.useState(profile.goalSport ?? "");
  const [status, setStatus] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    const res = await saveProfileAction({
      birthDate,
      sex,
      heightCm,
      weightKg,
      goalName: goalName || null,
      goalDate: goalDate || null,
      goalSport: goalSport || null,
    });
    setStatus(res);
    setSaving(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Anthropométrie (base DEJ v4.1 & physiologie)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="birthDate">Date de naissance</Label>
            <Input
              id="birthDate"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sex">Sexe biologique (Black 1996)</Label>
            <NativeSelect
              id="sex"
              value={sex}
              onChange={(e) => setSex(e.target.value as "M" | "F")}
            >
              <option value="M">Homme</option>
              <option value="F">Femme</option>
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor="heightCm">Taille (cm)</Label>
            <Input
              id="heightCm"
              type="number"
              step="0.5"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="weightKg">Poids de référence (kg)</Label>
            <Input
              id="weightKg"
              type="number"
              step="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              required
            />
            <p className="text-[11px] text-muted-foreground">
              Utilisé en repli si aucun poids n&apos;est saisi dans le Check-in.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Objectif principal (bandeau J-XX du calendrier)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-1">
            <Label htmlFor="goalName">Nom de l&apos;objectif</Label>
            <Input
              id="goalName"
              placeholder="ex. Marathon de Paris"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="goalDate">Date cible</Label>
            <Input
              id="goalDate"
              type="date"
              value={goalDate}
              onChange={(e) => setGoalDate(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="goalSport">Discipline</Label>
            <NativeSelect
              id="goalSport"
              value={goalSport}
              onChange={(e) => setGoalSport(e.target.value)}
            >
              <option value="">—</option>
              {SPORT_VALUES.map((s) => (
                <option key={s} value={s}>
                  {SPORT_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3">
        {status ? (
          <p
            className={`text-xs font-medium ${
              status.ok
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-destructive"
            }`}
          >
            {status.message}
          </p>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={saving}>
          {saving ? "Enregistrement..." : "Enregistrer le profil"}
        </Button>
      </div>
    </form>
  );
}
