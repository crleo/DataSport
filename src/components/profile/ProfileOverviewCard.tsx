import { Activity, Flag, Heart, Ruler, Scale, UserRound, Zap } from "lucide-react";
import type { AthleteProfileRow } from "@/db/schema";
import { diffDays, formatFrDateLabel } from "@/lib/date";
import { formatPace } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

function computeAgeYears(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return Math.max(10, age);
}

export function ProfileOverviewCard({
  profile,
  today,
  currentWeightKg,
  latestWeightDate,
  totalCompletedWorkouts,
}: {
  profile: AthleteProfileRow;
  today: string;
  currentWeightKg: number;
  latestWeightDate: string | null;
  totalCompletedWorkouts: number;
}) {
  const age = computeAgeYears(profile.birthDate, today);
  const heightM = profile.heightCm / 100;
  const bmi = heightM > 0 ? currentWeightKg / (heightM * heightM) : 0;
  const wPerKg = currentWeightKg > 0 ? profile.bikeLt2Watts / currentWeightKg : 0;
  const daysLeft = profile.goalDate ? diffDays(today, profile.goalDate) : null;

  return (
    <Card className="matte-hero">
      <CardContent className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-12 w-12 rounded-2xl border border-[#c4b5fd]/40 bg-[#c4b5fd]/18 flex items-center justify-center text-[#6d5ca6] dark:text-[#c4b5fd] shrink-0">
              <UserRound className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                  Fiche Athlète
                </h2>
                <Badge variant="secondary">
                  {profile.sex === "M" ? "Homme" : "Femme"} · {age} ans
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
                {totalCompletedWorkouts} séance{totalCompletedWorkouts > 1 ? "s" : ""} réalisée{totalCompletedWorkouts > 1 ? "s" : ""}
                {latestWeightDate ? ` · Dernière pesée ${latestWeightDate}` : ""}
              </p>
            </div>
          </div>

          {profile.goalName && profile.goalDate && daysLeft != null && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#ebe0a8]/35 bg-[#ebe0a8]/12 px-3 py-1.5 text-xs">
              <Flag className="h-3.5 w-3.5 text-[#8a6d1f] dark:text-[#ebe0a8] shrink-0" />
              <span className="font-bold">{profile.goalName}</span>
              <span className="text-muted-foreground hidden sm:inline">
                ({formatFrDateLabel(profile.goalDate)})
              </span>
              <Badge variant="warning">
                {daysLeft > 0 ? `J-${daysLeft}` : daysLeft === 0 ? "JOUR J" : `J+${Math.abs(daysLeft)}`}
              </Badge>
            </div>
          )}
        </div>

        {/* Core anthropometric & physiological metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-2xl border border-border/80 bg-secondary/40 p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Ruler className="h-3.5 w-3.5 text-[#c4b5fd]" />
              Taille / IMC
            </p>
            <p className="text-lg font-extrabold tabular-nums mt-1">
              {profile.heightCm} <span className="text-xs font-medium text-muted-foreground">cm</span>
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">IMC {bmi.toFixed(1)}</p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-secondary/40 p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Scale className="h-3.5 w-3.5 text-[#ebe0a8]" />
              Poids
            </p>
            <p className="text-lg font-extrabold tabular-nums mt-1">
              {currentWeightKg.toFixed(1)} <span className="text-xs font-medium text-muted-foreground">kg</span>
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              Réf. {profile.weightKg.toFixed(1)} kg
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-secondary/40 p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Heart className="h-3.5 w-3.5 text-[#df8492]" />
              FC Repos / Max
            </p>
            <p className="text-lg font-extrabold tabular-nums mt-1">
              {profile.restingHr} / {profile.maxHr}
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              LT2 Run {profile.runLt2Hr} bpm
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-secondary/40 p-3">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Zap className="h-3.5 w-3.5 text-[#ebe0a8]" />
              Seuils clés
            </p>
            <p className="text-lg font-extrabold tabular-nums mt-1">
              {profile.bikeLt2Watts} W
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {wPerKg.toFixed(2)} W/kg · Run {formatPace(profile.runLt2PaceSec)}
            </p>
          </div>
        </div>

        {/* 3-Zone summary strip */}
        <div className="grid gap-2 sm:grid-cols-3 text-xs pt-0.5">
          <div className="rounded-xl border border-[#80c4a8]/30 bg-[#80c4a8]/10 px-3 py-2 flex items-center justify-between">
            <span className="font-bold text-[#2e7d5f] dark:text-[#80c4a8]">Z1 Endurance</span>
            <span className="tabular-nums text-muted-foreground">
              &lt; {profile.runLt1Hr} bpm · &lt; {profile.bikeLt1Watts} W
            </span>
          </div>
          <div className="rounded-xl border border-[#ebe0a8]/35 bg-[#ebe0a8]/12 px-3 py-2 flex items-center justify-between">
            <span className="font-bold text-[#8a6d1f] dark:text-[#ebe0a8]">Z2 Tempo / Seuil</span>
            <span className="tabular-nums text-muted-foreground">
              {profile.runLt1Hr}–{profile.runLt2Hr} bpm · {profile.bikeLt1Watts}–{profile.bikeLt2Watts} W
            </span>
          </div>
          <div className="rounded-xl border border-[#df8492]/35 bg-[#df8492]/10 px-3 py-2 flex items-center justify-between">
            <span className="font-bold text-[#b84b5d] dark:text-[#df8492]">Z3 Intense</span>
            <span className="tabular-nums text-muted-foreground">
              &gt; {profile.runLt2Hr} bpm · VDOT {profile.vdot}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
