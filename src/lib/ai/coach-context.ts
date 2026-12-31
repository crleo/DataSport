import { and, asc, desc, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { dailyWellness, injuryLogs, workouts } from "@/db/schema";
import { addDays, todayIso } from "@/lib/date";
import {
  computeFosterMonotony,
  computePmcSeries,
  computeZoneDistribution,
} from "@/lib/physiology/analytics";
import { computeRedsRadar } from "@/lib/nutrition/reds-radar";
import { computeDejForDateRange } from "@/db/queries/nutrition";
import { getOrCreateProfile } from "@/db/queries/settings";
import { getWorkoutAnalysisData } from "@/db/queries/workout-detail";
import { BODY_PART_LABELS, INJURY_SIDE_LABELS, INJURY_STATUS_LABELS } from "@/lib/schemas/injury";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { coachWorkoutImportSchema, type CoachWorkoutImport } from "@/lib/schemas/workout";
import { formatDuration, formatPace, formatSwimPace } from "@/lib/utils";

/** Builds a compact, high-signal system prompt with the athlete's live DataSport telemetry. */
export async function buildLiveCoachSystemPrompt(options?: {
  workoutId?: string | null;
}): Promise<string> {
  const today = todayIso();
  const from14 = addDays(today, -13);
  const from30 = addDays(today, -29);
  const from120 = addDays(today, -120);
  const to14 = addDays(today, 14);

  const [profile, allWorkouts, wellness14, dej14, recentInjuries, focusedSession] = await Promise.all([
    getOrCreateProfile(),
    db
      .select()
      .from(workouts)
      .where(and(gte(workouts.date, from120), lte(workouts.date, to14)))
      .orderBy(asc(workouts.date))
      .all(),
    db
      .select()
      .from(dailyWellness)
      .where(and(gte(dailyWellness.date, from14), lte(dailyWellness.date, today)))
      .orderBy(asc(dailyWellness.date))
      .all(),
    computeDejForDateRange(from14, today),
    db
      .select()
      .from(injuryLogs)
      .where(gte(injuryLogs.date, from30))
      .orderBy(desc(injuryLogs.date))
      .all(),
    options?.workoutId ? getWorkoutAnalysisData(options.workoutId) : Promise.resolve(null),
  ]);

  const pmc = computePmcSeries({ workouts: allWorkouts, today, historyDays: 28, projectionDays: 7 });
  const zones28 = computeZoneDistribution(allWorkouts, today, 28);
  const foster = computeFosterMonotony(allWorkouts, today);
  const reds = computeRedsRadar({
    profile,
    elapsedDaysDej: dej14.days,
    recentWellness: wellness14,
    tsb: pmc.current.tsb,
    acwr: pmc.current.acwr,
  });

  const recentWorkouts = allWorkouts
    .filter((w) => w.date >= from14 && w.date <= addDays(today, 7))
    .map((w) => {
      const dur = formatDuration(w.durationSec ?? w.plannedDurationSec);
      const km = (w.distanceM ?? w.plannedDistanceM)
        ? `${(((w.distanceM ?? w.plannedDistanceM) ?? 0) / 1000).toFixed(1)}km`
        : "";
      const pwr = w.normalizedPowerW ?? w.avgPowerW ? `${Math.round((w.normalizedPowerW ?? w.avgPowerW)!)}W` : "";
      const hr = w.avgHr ? `${Math.round(w.avgHr)}bpm` : "";
      const tss = Math.round(w.tss ?? w.plannedTss ?? 0);
      return `${w.date} [${w.status}] ${SPORT_LABELS[w.sport]} "${w.title}" ${dur} ${km} ${pwr} ${hr} TSS:${tss}`;
    });

  const recentWellness = wellness14.slice(-7).map(
    (d) =>
      `${d.date}: som ${d.sleepDurationMin ? (d.sleepDurationMin / 60).toFixed(1) + "h" : "—"}, RHR ${d.restingHr ?? "—"}, HRV ${d.hrvMs ?? "—"}, poids ${d.weightKg ?? "—"}kg, pas ${d.rawSteps ?? 0}`
  );

  const recentDej = dej14.days.slice(-7).map(
    (d) =>
      `${d.date}: DEJ ${Math.round(d.dejKcal)} kcal, Apports ${Math.round(d.intake.totalKcal)} kcal, Bilan ${Math.round(d.balanceKcal)} kcal, Sport net +${Math.round(d.sportNetKcal)}`
  );

  const injuryLines = recentInjuries.map(
    (i) =>
      `${i.date} [${INJURY_STATUS_LABELS[i.status]}] ${BODY_PART_LABELS[i.bodyPart]} (${INJURY_SIDE_LABELS[i.side]}) sévérité ${i.severity}/5${i.notes ? ` — ${i.notes}` : ""}`
  );

  const focusedBlock: string[] = [];
  if (focusedSession) {
    const fw = focusedSession.workout;
    const fa = focusedSession.analytics;
    const fd = focusedSession.diagnosis;
    const dur = formatDuration(fw.durationSec ?? fw.plannedDurationSec);
    const dist = fw.distanceM ? `${(fw.distanceM / 1000).toFixed(2)} km` : "—";
    const paceOrPwr =
      fw.sport === "run" && fw.avgPaceSecKm
        ? `Allure ${formatPace(fw.avgPaceSecKm)}${fw.ngpSecKm ? ` (NGP ${formatPace(fw.ngpSecKm)})` : ""}`
        : fw.normalizedPowerW || fw.avgPowerW
          ? `NP ${Math.round(fw.normalizedPowerW ?? fw.avgPowerW ?? 0)} W (moy ${Math.round(fw.avgPowerW ?? 0)} W)`
          : "";
    const diagLines = fd.map((d) => `${d.title} (${d.detail})`).join(" | ");
    focusedBlock.push(
      "",
      "=== SÉANCE CIBLÉE PAR L'ATHLÈTE ===",
      `${fw.date} · ${SPORT_LABELS[fw.sport]} · "${fw.title}"`,
      `Durée ${dur} | Dist ${dist} | D+ ${Math.round(fw.elevationGainM ?? 0)}m | ${paceOrPwr} | FC ${Math.round(fw.avgHr ?? 0)}/${Math.round(fw.maxHr ?? 0)} bpm | TSS ${Math.round(fw.tss ?? 0)} | RPE ${fw.rpe ?? "—"}`,
      `Zones: Z1 ${Math.round(fa.zoneSec.z1 / 60)}m · Z2 ${Math.round(fa.zoneSec.z2 / 60)}m · Z3 ${Math.round(fa.zoneSec.z3 / 60)}m | Découplage: ${fa.decouplingPct ?? "—"}% | EF: ${fa.efficiencyFactor ?? "—"}`,
      ...(diagLines ? [`Diagnostic auto: ${diagLines}`] : [])
    );
    if (fa.durability) {
      focusedBlock.push(
        `Durabilité: score ${fa.durability.score ?? "—"}/100 | Dérive FC ${fa.durability.hrDriftPct ?? "—"}% | Dérive allure ${fa.durability.paceDriftPct ?? "—"}% | Dérive puissance ${fa.durability.powerDriftPct ?? "—"}%`
      );
    }
    if (focusedSession.autoSplits.length > 0) {
      const splitSummary = focusedSession.autoSplits
        .slice(0, 15)
        .map(
          (s) =>
            `km${s.index}:${s.avgPaceSecKm ? formatPace(s.avgPaceSecKm) : ""}${s.avgPowerW ? `${Math.round(s.avgPowerW)}W` : ""}/${s.avgHr ? `${Math.round(s.avgHr)}bpm` : "—"}`
        )
        .join(" ");
      focusedBlock.push(`Splits (extraits): ${splitSummary}`);
    }
    if (fw.notes) focusedBlock.push(`Notes athlète: ${fw.notes}`);
  }

  return [
    `Tu es le Coach Endurance IA intégré à DataSport. Date du jour : ${today}.`,
    `Réponds en français, de manière sobre, précise, chiffrée et orientée action (modèle 3 zones Z1 < LT1 / Z2 LT1-LT2 / Z3 > LT2, vélo analysé par puissance).`,
    "",
    "=== PROFIL & SEUILS ===",
    `${profile.sex}, né(e) ${profile.birthDate}, ${profile.heightCm}cm, ${profile.weightKg}kg`,
    `Course: FC LT1 ${profile.runLt1Hr} / LT2 ${profile.runLt2Hr} bpm | Allure LT1 ${formatPace(profile.runLt1PaceSec)} / LT2 ${formatPace(profile.runLt2PaceSec)} | VDOT ${profile.vdot}`,
    `Vélo: FC LT1 ${profile.bikeLt1Hr} / LT2 ${profile.bikeLt2Hr} bpm | Puissance LT1 ${profile.bikeLt1Watts}W / FTP ${profile.bikeLt2Watts}W`,
    `Natation CSS: ${formatSwimPace(profile.swimCssSec100m)} | RHR ${profile.restingHr} / FCmax ${profile.maxHr}`,
    profile.goalName && profile.goalDate ? `Objectif: ${profile.goalName} (${profile.goalDate})` : "Objectif: non défini",
    "",
    "=== CHARGE & POLARISATION ===",
    `PMC: CTL ${pmc.current.ctl} | ATL ${pmc.current.atl} | TSB ${pmc.current.tsb} | ACWR ${pmc.current.acwr ?? "—"}`,
    `3 Zones (28j, ${zones28.tidModel}): Z1 ${zones28.z1Pct}% (${zones28.z1Min}m) | Z2 ${zones28.z2Pct}% (${zones28.z2Min}m) | Z3 ${zones28.z3Pct}% (${zones28.z3Min}m)`,
    `Foster 7j: sRPE ${foster.weeklySrpe} | Monotonie ${foster.monotony} | Contrainte ${foster.strain}`,
    `RED-S: ${reds.riskLevel} (${reds.score}/100) | EA ${reds.energyAvailabilityKcalKgFfm ?? "—"} kcal/kg FFM | Bilan 7j ${reds.avgBalance7dKcal ?? "—"} kcal/j`,
    "",
    "=== SÉANCES (-14j à +7j) ===",
    recentWorkouts.join("\n") || "Aucune séance.",
    "",
    "=== RÉCUPÉRATION (7j) ===",
    recentWellness.join("\n") || "Aucun check-in.",
    "",
    "=== DOULEURS / BLESSURES (30j) ===",
    injuryLines.join("\n") || "Aucune douleur déclarée.",
    "",
    "=== NUTRITION DEJ (7j) ===",
    recentDej.join("\n") || "Aucune donnée.",
    ...focusedBlock,
    "",
    "=== RÈGLE DE PROPOSITION DE SÉANCE ===",
    "Si tu proposes une séance concrète à planifier dans le calendrier, termine ta réponse par UN bloc JSON valide exactement balisé ```datasport-workout ... ``` respectant ce format :",
    `{"date":"YYYY-MM-DD","sport":"run|bike|swim|strength|mobility","title":"Titre court","notes":"Consignes","structure":[{"type":"warmup","durationSec":900,"targetZone":"Z1","label":"Échauffement"},{"type":"repeat","repeats":4,"steps":[{"type":"active","durationSec":240,"targetZone":"Z3","label":"Effort"},{"type":"recovery","durationSec":120,"targetZone":"Z1","label":"Récup"}]},{"type":"cooldown","durationSec":600,"targetZone":"Z1"}]}`,
  ].join("\n");
}

/** Extracts and validates a ```datasport-workout JSON block from Gemini's response. */
export function extractSuggestedWorkout(
  text: string
): { cleanText: string; workout: CoachWorkoutImport | null } {
  const regex = /```(?:datasport-workout|plansport-workout)\s*([\s\S]*?)```/i;
  const match = text.match(regex);
  if (!match) return { cleanText: text, workout: null };

  try {
    const parsed = coachWorkoutImportSchema.safeParse(JSON.parse(match[1].trim()));
    if (!parsed.success) return { cleanText: text, workout: null };
    const cleanText = text.replace(regex, "").trim();
    return { cleanText, workout: parsed.data };
  } catch {
    return { cleanText: text, workout: null };
  }
}
