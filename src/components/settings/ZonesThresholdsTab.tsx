"use client";

import * as React from "react";
import { Save } from "lucide-react";
import { saveThresholdsAction } from "@/actions/settings";
import type { AthleteProfileRow } from "@/db/schema";
import type { ActivityPerfSummary } from "@/lib/physiology/performance-estimator";
import { todayIso } from "@/lib/date";
import { formatPaceInput, parsePaceInput } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  ActivityAutoEstimatorCard,
  type AutoApplyPayload,
} from "./ActivityAutoEstimatorCard";
import { QuickRecordEstimatorCard } from "./QuickRecordEstimatorCard";
import { SportZonesVisualCard, type ZonesFormState } from "./SportZonesVisualCard";

export function ZonesThresholdsTab({
  profile,
  activities = [],
  latestRestingHr = null,
}: {
  profile: AthleteProfileRow;
  activities?: ActivityPerfSummary[];
  latestRestingHr?: number | null;
}) {
  const [state, setState] = React.useState<ZonesFormState>({
    effectiveDate: todayIso(),
    restingHr: String(profile.restingHr),
    maxHr: String(profile.maxHr),
    runLt1Hr: String(profile.runLt1Hr),
    runLt2Hr: String(profile.runLt2Hr),
    runLt1PaceText: formatPaceInput(profile.runLt1PaceSec),
    runLt2PaceText: formatPaceInput(profile.runLt2PaceSec),
    vdot: String(profile.vdot),
    bikeLt1Hr: String(profile.bikeLt1Hr),
    bikeLt2Hr: String(profile.bikeLt2Hr),
    bikeLt1Watts: String(profile.bikeLt1Watts),
    bikeLt2Watts: String(profile.bikeLt2Watts),
    swimCssText: formatPaceInput(profile.swimCssSec100m),
    note: "",
  });
  const [status, setStatus] = React.useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = React.useState(false);

  const updateState = React.useCallback((patch: Partial<ZonesFormState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const applyEstimate = React.useCallback((patch: AutoApplyPayload) => {
    setState((prev) => ({
      ...prev,
      ...(patch.vdot !== undefined ? { vdot: String(patch.vdot) } : {}),
      ...(patch.runLt1PaceSec !== undefined
        ? { runLt1PaceText: formatPaceInput(patch.runLt1PaceSec) }
        : {}),
      ...(patch.runLt2PaceSec !== undefined
        ? { runLt2PaceText: formatPaceInput(patch.runLt2PaceSec) }
        : {}),
      ...(patch.bikeLt1Watts !== undefined
        ? { bikeLt1Watts: String(patch.bikeLt1Watts) }
        : {}),
      ...(patch.bikeLt2Watts !== undefined
        ? { bikeLt2Watts: String(patch.bikeLt2Watts) }
        : {}),
      ...(patch.swimCssSec100m !== undefined
        ? { swimCssText: formatPaceInput(patch.swimCssSec100m) }
        : {}),
      ...(patch.restingHr !== undefined ? { restingHr: String(patch.restingHr) } : {}),
      ...(patch.maxHr !== undefined ? { maxHr: String(patch.maxHr) } : {}),
      ...(patch.runLt1Hr !== undefined ? { runLt1Hr: String(patch.runLt1Hr) } : {}),
      ...(patch.runLt2Hr !== undefined ? { runLt2Hr: String(patch.runLt2Hr) } : {}),
      ...(patch.bikeLt1Hr !== undefined ? { bikeLt1Hr: String(patch.bikeLt1Hr) } : {}),
      ...(patch.bikeLt2Hr !== undefined ? { bikeLt2Hr: String(patch.bikeLt2Hr) } : {}),
      ...(patch.noteHint && !prev.note.trim() ? { note: patch.noteHint } : {}),
    }));
    setStatus({
      ok: true,
      message: "Seuils pré-remplis. Vérifie les zones ci-dessous puis clique sur Enregistrer.",
    });
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const runLt1PaceSec = parsePaceInput(state.runLt1PaceText);
    const runLt2PaceSec = parsePaceInput(state.runLt2PaceText);
    const swimCssSec100m = parsePaceInput(state.swimCssText);

    if (!runLt1PaceSec || !runLt2PaceSec || !swimCssSec100m) {
      setStatus({
        ok: false,
        message: "Format d'allure invalide. Utilise mm:ss (ex. 5:00 ou 1:45).",
      });
      return;
    }

    setSaving(true);
    setStatus(null);
    const res = await saveThresholdsAction({
      effectiveDate: state.effectiveDate,
      runLt1Hr: state.runLt1Hr,
      runLt2Hr: state.runLt2Hr,
      runLt1PaceSec,
      runLt2PaceSec,
      vdot: state.vdot,
      bikeLt1Hr: state.bikeLt1Hr,
      bikeLt2Hr: state.bikeLt2Hr,
      bikeLt1Watts: state.bikeLt1Watts,
      bikeLt2Watts: state.bikeLt2Watts,
      swimCssSec100m,
      restingHr: state.restingHr,
      maxHr: state.maxHr,
      note: state.note || null,
    });
    setStatus(res);
    setSaving(false);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <ActivityAutoEstimatorCard
        activities={activities}
        latestRestingHr={latestRestingHr}
        weightKg={profile.weightKg}
        restingHr={Number(state.restingHr) || profile.restingHr}
        maxHr={Number(state.maxHr) || profile.maxHr}
        onApply={applyEstimate}
      />

      <QuickRecordEstimatorCard
        weightKg={profile.weightKg}
        onApply={applyEstimate}
      />

      <SportZonesVisualCard
        state={state}
        weightKg={profile.weightKg}
        onChange={updateState}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
        {status ? (
          <p
            className={`text-xs font-medium ${
              status.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
            }`}
          >
            {status.message}
          </p>
        ) : (
          <span className="text-xs text-muted-foreground">
            Les seuils enregistrés calibrent tes zones Analytics, ton PMC et tous tes plans générés.
          </span>
        )}
        <Button type="submit" disabled={saving}>
          <Save className="h-3.5 w-3.5" />
          {saving ? "Enregistrement..." : "Enregistrer et historiser"}
        </Button>
      </div>
    </form>
  );
}
