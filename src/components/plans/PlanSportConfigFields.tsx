"use client";

import * as React from "react";
import { Bike, Footprints, Waves } from "lucide-react";
import {
  TRIATHLON_SPECS,
  type AthleteHistoryCalibration,
  type CrossTrainSport,
  type PlanDisciplineMode,
  type TriathlonFormat,
} from "@/lib/training/plan-types";
import { cn } from "@/lib/utils";
import { Input, Label } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";

export interface BuilderFormValues {
  raceName: string;
  disciplineMode: PlanDisciplineMode;
  triathlonFormat: TriathlonFormat;
  useFreeDuration: boolean;
  goalDate: string;
  durationWeeks: string;
  distanceKm: string;
  elevationGainM: string;
  maxHoursPerWeek: string;
  runSessions: string;
  bikeSessions: string;
  swimSessions: string;
  strengthSessions: string;
  crossTrainSessions: string;
  crossTrainSport: CrossTrainSport;
  useHistoryCalibration: boolean;
  isFlexible: boolean;
  setAsPrimaryGoal: boolean;
  constraints: string;
}

const MODES: Array<{ id: PlanDisciplineMode; label: string; icon: React.ReactNode }> = [
  { id: "run_trail", label: "Course / Trail", icon: <Footprints className="h-3.5 w-3.5" /> },
  { id: "bike", label: "Cyclisme", icon: <Bike className="h-3.5 w-3.5" /> },
  { id: "triathlon", label: "Triathlon (S/M/L/XL)", icon: <Waves className="h-3.5 w-3.5" /> },
];

export function PlanSportConfigFields({
  form,
  calibration,
  onPatch,
}: {
  form: BuilderFormValues;
  calibration: AthleteHistoryCalibration;
  onPatch: (patch: Partial<BuilderFormValues>) => void;
}) {
  function applyTriDefaults(fmt: TriathlonFormat, setName = false) {
    const spec = TRIATHLON_SPECS[fmt];
    onPatch({
      disciplineMode: "triathlon",
      triathlonFormat: fmt,
      distanceKm: String(spec.totalKm),
      maxHoursPerWeek: String(spec.defaultHours),
      swimSessions: String(spec.defaultSessions.swim),
      bikeSessions: String(spec.defaultSessions.bike),
      runSessions: String(spec.defaultSessions.run),
      strengthSessions: String(spec.defaultSessions.strength),
      ...(setName && !form.raceName.trim() ? { raceName: `Triathlon ${spec.label}` } : {}),
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() =>
              m.id === "triathlon" ? applyTriDefaults(form.triathlonFormat) : onPatch({ disciplineMode: m.id })
            }
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              form.disciplineMode === m.id
                ? "border-primary bg-primary/15 text-foreground"
                : "border-border bg-card text-muted-foreground hover:text-foreground"
            )}
          >
            {m.icon}
            {m.label}
          </button>
        ))}
      </div>

      {form.disciplineMode === "triathlon" && (
        <div className="flex flex-wrap gap-1.5">
          {(["S", "M", "L", "XL"] as TriathlonFormat[]).map((fmt) => {
            const spec = TRIATHLON_SPECS[fmt];
            return (
              <button
                key={fmt}
                type="button"
                onClick={() => applyTriDefaults(fmt, true)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-[11px] transition-colors cursor-pointer text-left",
                  form.triathlonFormat === fmt
                    ? "border-primary bg-primary/15 text-foreground font-semibold"
                    : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground"
                )}
              >
                <div>{spec.label}</div>
                <div className="text-[10px] opacity-80">
                  {spec.swimM}m · {spec.bikeKm}km · {spec.runKm}km
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-12">
        <div className="sm:col-span-5 space-y-1">
          <Label>Nom du plan / objectif</Label>
          <Input
            value={form.raceName}
            onChange={(e) => onPatch({ raceName: e.target.value })}
            placeholder={form.disciplineMode === "triathlon" ? "ex. Triathlon L Vichy" : "ex. Semi-Marathon d'Annecy"}
            required
          />
        </div>

        <div className="sm:col-span-3 space-y-1">
          <div className="flex items-center justify-between">
            <Label>{form.useFreeDuration ? "Durée (semaines)" : "Date objectif"}</Label>
            <button
              type="button"
              onClick={() => onPatch({ useFreeDuration: !form.useFreeDuration })}
              className="text-[10px] text-primary hover:underline cursor-pointer"
            >
              {form.useFreeDuration ? "Mettre une date" : "Durée libre"}
            </button>
          </div>
          {form.useFreeDuration ? (
            <Input type="number" min={4} max={24} value={form.durationWeeks} onChange={(e) => onPatch({ durationWeeks: e.target.value })} />
          ) : (
            <Input type="date" value={form.goalDate} onChange={(e) => onPatch({ goalDate: e.target.value })} required />
          )}
        </div>

        <div className="sm:col-span-2 space-y-1">
          <Label>Distance (km)</Label>
          <Input type="number" step="0.1" value={form.distanceKm} onChange={(e) => onPatch({ distanceKm: e.target.value })} placeholder="21.1" />
        </div>

        <div className="sm:col-span-2 space-y-1">
          <Label>Volume max (h/s)</Label>
          <Input type="number" step="0.5" min={2} max={30} value={form.maxHoursPerWeek} onChange={(e) => onPatch({ maxHoursPerWeek: e.target.value })} />
        </div>
      </div>

      {form.disciplineMode === "triathlon" ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="space-y-1">
            <Label>Séances Natation / sem.</Label>
            <Input type="number" min={0} max={7} value={form.swimSessions} onChange={(e) => onPatch({ swimSessions: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Séances Vélo / sem.</Label>
            <Input type="number" min={0} max={7} value={form.bikeSessions} onChange={(e) => onPatch({ bikeSessions: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Séances Course / sem.</Label>
            <Input type="number" min={0} max={7} value={form.runSessions} onChange={(e) => onPatch({ runSessions: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Séances Renfo / sem.</Label>
            <Input type="number" min={0} max={4} value={form.strengthSessions} onChange={(e) => onPatch({ strengthSessions: e.target.value })} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-2 space-y-1">
            <Label>{form.disciplineMode === "bike" ? "Séances Vélo" : "Séances Course"}</Label>
            <Input
              type="number"
              min={1}
              max={10}
              value={form.disciplineMode === "bike" ? form.bikeSessions : form.runSessions}
              onChange={(e) =>
                onPatch(form.disciplineMode === "bike" ? { bikeSessions: e.target.value } : { runSessions: e.target.value })
              }
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label>Séances Renfo</Label>
            <Input type="number" min={0} max={4} value={form.strengthSessions} onChange={(e) => onPatch({ strengthSessions: e.target.value })} />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <Label>Sport croisé / s.</Label>
            <Input type="number" min={0} max={5} value={form.crossTrainSessions} onChange={(e) => onPatch({ crossTrainSessions: e.target.value })} />
          </div>
          <div className="sm:col-span-3 space-y-1">
            <Label>Discipline croisée</Label>
            <NativeSelect value={form.crossTrainSport} onChange={(e) => onPatch({ crossTrainSport: e.target.value as CrossTrainSport })}>
              <option value="bike">Vélo (décharge)</option>
              <option value="swim">Natation</option>
              <option value="mix">Mix Vélo + Natation</option>
            </NativeSelect>
          </div>
          <div className="sm:col-span-3 space-y-1">
            <Label>Dénivelé D+ (m)</Label>
            <Input type="number" min={0} value={form.elevationGainM} onChange={(e) => onPatch({ elevationGainM: e.target.value })} placeholder="0 (≥ 500 = Trail)" />
          </div>
        </div>
      )}

      <div className="rounded-lg border border-border/80 bg-secondary/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <label className="inline-flex items-center gap-2 cursor-pointer text-foreground">
          <input type="checkbox" checked={form.useHistoryCalibration} onChange={(e) => onPatch({ useHistoryCalibration: e.target.checked })} className="accent-primary" />
          Calibrage auto sur mon historique récent
        </label>
        <span className="text-muted-foreground tabular-nums">
          4 dernières sem. : <strong>{calibration.recentWeeklyHours} h/sem</strong> · CTL <strong>{calibration.currentCtl}</strong> ({calibration.workoutsLast28d} séances)
        </span>
      </div>
    </div>
  );
}
