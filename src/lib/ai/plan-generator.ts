import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import { generateAiJson } from "@/lib/ai/llm-client";
import { buildLiveCoachSystemPrompt } from "@/lib/ai/coach-context";
import { addDays, diffDays, getWeekDates, todayIso } from "@/lib/date";
import { SPORT_VALUES, type SportType } from "@/lib/schemas/settings";
import type { WorkoutStep } from "@/lib/schemas/workout";

// --- 1. Structured Training Plan Generation via AI (Gemini fixed or OpenAI-compatible) ---

const generatedStepSchema = z.object({
  type: z.enum(["warmup", "active", "recovery", "cooldown"]).catch("active"),
  durationMin: z.coerce.number().min(1).max(360).catch(15),
  targetZone: z.enum(["Z1", "Z2", "Z3"]).catch("Z1"),
  label: z.string().optional(),
});

export const generatedSessionSchema = z.object({
  weekIndex: z.coerce.number().int().min(0).max(20),
  sport: z.enum(SPORT_VALUES).catch("run"),
  title: z.string().min(2).max(140),
  plannedDurationMin: z.coerce.number().int().min(15).max(360),
  plannedTss: z.coerce.number().min(10).max(400),
  notes: z.string().max(400).optional(),
  steps: z.array(generatedStepSchema).max(8).optional(),
});

export const generatedPlanSchema = z.object({
  summary: z.string().max(700).default(""),
  blocks: z.array(
    z.object({
      name: z.string().min(2).max(80),
      phase: z.enum(["base", "build", "specific", "taper", "recovery"]).catch("build"),
      startWeekIndex: z.coerce.number().int().min(0),
      endWeekIndex: z.coerce.number().int().min(0),
      targetWeeklyTss: z.coerce.number().int().min(80).max(1400),
    })
  ),
  sessions: z.array(generatedSessionSchema),
});

export type GeneratedPlanDraft = {
  summary: string;
  planName: string;
  sport: SportType;
  goalDate: string;
  distanceKm?: number | null;
  elevationGainM?: number | null;
  location?: string | null;
  isFlexible: boolean;
  blocks: Array<{
    name: string;
    phase: "base" | "build" | "specific" | "taper" | "recovery";
    startDate: string;
    endDate: string;
    targetWeeklyTss: number;
  }>;
  sessions: Array<{
    id: string;
    weekStart: string;
    date: string;
    sport: SportType;
    title: string;
    plannedDurationMin: number;
    plannedTss: number;
    notes?: string;
    structure?: WorkoutStep[];
  }>;
};

const PLAN_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    blocks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          phase: { type: Type.STRING, enum: ["base", "build", "specific", "taper", "recovery"] },
          startWeekIndex: { type: Type.INTEGER },
          endWeekIndex: { type: Type.INTEGER },
          targetWeeklyTss: { type: Type.INTEGER },
        },
        required: ["name", "phase", "startWeekIndex", "endWeekIndex", "targetWeeklyTss"],
      },
    },
    sessions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          weekIndex: { type: Type.INTEGER },
          sport: { type: Type.STRING, enum: ["run", "bike", "swim", "strength", "mobility", "other"] },
          title: { type: Type.STRING },
          plannedDurationMin: { type: Type.INTEGER },
          plannedTss: { type: Type.NUMBER },
          notes: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, enum: ["warmup", "active", "recovery", "cooldown"] },
                durationMin: { type: Type.INTEGER },
                targetZone: { type: Type.STRING, enum: ["Z1", "Z2", "Z3"] },
                label: { type: Type.STRING },
              },
              required: ["type", "durationMin", "targetZone"],
            },
          },
        },
        required: ["weekIndex", "sport", "title", "plannedDurationMin", "plannedTss"],
      },
    },
  },
  required: ["summary", "blocks", "sessions"],
};

export async function generateTrainingPlanWithAi(input: {
  raceName: string;
  sport: SportType;
  goalDate: string;
  distanceKm?: number | null;
  elevationGainM?: number | null;
  location?: string | null;
  sessionsPerWeek: number;
  maxHoursPerWeek: number;
  includeStrength: boolean;
  includeCrossTraining: boolean;
  isFlexible: boolean;
  constraints?: string;
}): Promise<{ draft: GeneratedPlanDraft; modelUsed: string }> {
  const today = todayIso();
  const thisMonday = getWeekDates(today)[0];
  const rawWeeks = Math.max(2, Math.ceil(diffDays(thisMonday, input.goalDate) / 7));
  // Keep AI JSON output compact (max 10 weeks) to prevent token truncation on Flash models
  const totalWeeks = Math.min(10, Math.max(2, rawWeeks));
  const startMonday =
    rawWeeks > totalWeeks
      ? addDays(getWeekDates(input.goalDate)[0], -(totalWeeks - 1) * 7)
      : thisMonday;

  const coachContext = await buildLiveCoachSystemPrompt();
  const prompt = `Tu es un entraîneur d'endurance expert (modèle polarisé 3 zones Z1 < LT1, Z2 LT1-LT2, Z3 > LT2).
Construis un plan progressif de ${totalWeeks} semaines (weekIndex de 0 à ${totalWeeks - 1}, dernière semaine = affûtage jusqu'à la course le ${input.goalDate}).

Course cible : ${input.raceName} (${input.sport}${input.distanceKm ? `, ${input.distanceKm} km` : ""}${input.elevationGainM ? `, ${input.elevationGainM}m D+` : ""}${input.location ? `, ${input.location}` : ""}).
Contraintes :
- ${input.sessionsPerWeek} séances/semaine, max ${input.maxHoursPerWeek} h/semaine.
- Renforcement : ${input.includeStrength ? "oui (1/sem max hors affûtage)" : "non"}.
- Sport croisé : ${input.includeCrossTraining ? "oui" : "non"}.
- Format : ${input.isFlexible ? "lots flexibles par semaine" : "séances datées"}.
${input.constraints ? `- Précisions : ${input.constraints}` : ""}

Réponds STRICTEMENT avec un objet JSON valide contenant :
{
  "summary": "résumé court (max 300 car.)",
  "blocks": [{ "name": "...", "phase": "base|build|specific|taper|recovery", "startWeekIndex": 0, "endWeekIndex": 2, "targetWeeklyTss": 320 }],
  "sessions": [{ "weekIndex": 0, "sport": "run|bike|swim|strength|mobility|other", "title": "...", "plannedDurationMin": 50, "plannedTss": 45, "notes": "...", "steps": [{ "type": "warmup|active|recovery|cooldown", "durationMin": 15, "targetZone": "Z1|Z2|Z3", "label": "..." }] }]
}

Contexte athlète :
${coachContext}`;

  const { result, modelUsed } = await generateAiJson({
    prompt,
    geminiSchema: PLAN_GEMINI_SCHEMA,
    parse: (raw) => generatedPlanSchema.parse(raw),
  });

  const blocks = result.blocks.map((b) => {
    const sIdx = Math.min(totalWeeks - 1, Math.max(0, b.startWeekIndex));
    const eIdx = Math.min(totalWeeks - 1, Math.max(sIdx, b.endWeekIndex));
    return {
      name: b.name,
      phase: b.phase,
      startDate: addDays(startMonday, sIdx * 7),
      endDate: addDays(startMonday, eIdx * 7 + 6),
      targetWeeklyTss: b.targetWeeklyTss,
    };
  });

  const dayOffsets = [1, 3, 5, 6, 2, 4, 0];
  const weekCounts = new Map<number, number>();

  const sessions = result.sessions.map((s, idx) => {
    const wIdx = Math.min(totalWeeks - 1, Math.max(0, s.weekIndex));
    const weekStart = addDays(startMonday, wIdx * 7);
    const nInWeek = weekCounts.get(wIdx) ?? 0;
    weekCounts.set(wIdx, nInWeek + 1);
    const offset = dayOffsets[nInWeek % dayOffsets.length];
    const date = input.isFlexible ? weekStart : addDays(weekStart, offset);

    const structure: WorkoutStep[] | undefined =
      s.steps && s.steps.length > 0
        ? s.steps.map((st) => ({
            type: st.type,
            durationSec: Math.round(st.durationMin * 60),
            targetZone: st.targetZone,
            label: st.label,
          }))
        : undefined;

    return {
      id: `draft-${idx}`,
      weekStart,
      date,
      sport: s.sport,
      title: s.title,
      plannedDurationMin: s.plannedDurationMin,
      plannedTss: Math.round(s.plannedTss),
      notes: s.notes,
      structure,
    };
  });

  return {
    draft: {
      summary: result.summary,
      planName: input.raceName,
      sport: input.sport,
      goalDate: input.goalDate,
      distanceKm: input.distanceKm ?? null,
      elevationGainM: input.elevationGainM ?? null,
      location: input.location ?? null,
      isFlexible: input.isFlexible,
      blocks,
      sessions,
    },
    modelUsed,
  };
}

// --- 2. Weekly Re-Adaptation via AI ---

const adaptedWeekSchema = z.object({
  rationale: z.string().max(500).default(""),
  sessions: z.array(
    z.object({
      sport: z.enum(SPORT_VALUES).catch("run"),
      title: z.string().min(2).max(140),
      plannedDurationMin: z.coerce.number().int().min(15).max(300),
      plannedTss: z.coerce.number().min(10).max(350),
      notes: z.string().max(300).optional(),
      steps: z.array(generatedStepSchema).max(6).optional(),
    })
  ),
});

const ADAPT_WEEK_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    rationale: { type: Type.STRING },
    sessions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          sport: { type: Type.STRING, enum: ["run", "bike", "swim", "strength", "mobility", "other"] },
          title: { type: Type.STRING },
          plannedDurationMin: { type: Type.INTEGER },
          plannedTss: { type: Type.NUMBER },
          notes: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, enum: ["warmup", "active", "recovery", "cooldown"] },
                durationMin: { type: Type.INTEGER },
                targetZone: { type: Type.STRING, enum: ["Z1", "Z2", "Z3"] },
                label: { type: Type.STRING },
              },
              required: ["type", "durationMin", "targetZone"],
            },
          },
        },
        required: ["sport", "title", "plannedDurationMin", "plannedTss"],
      },
    },
  },
  required: ["rationale", "sessions"],
};

export interface AdaptedWeekProposal {
  rationale: string;
  sessions: Array<{
    sport: SportType;
    title: string;
    plannedDurationMin: number;
    plannedTss: number;
    notes?: string;
    structure?: WorkoutStep[];
  }>;
}

export async function adaptWeekWithAi(input: {
  weekStart: string;
  currentTargets: Array<{ sport: SportType; title: string; status: string; plannedDurationMin: number | null }>;
  completedWorkouts: Array<{ sport: SportType; title: string; date: string; durationMin: number | null; tss: number | null }>;
  userRequest: string;
}): Promise<{ proposal: AdaptedWeekProposal; modelUsed: string }> {
  const coachContext = await buildLiveCoachSystemPrompt();
  const prompt = `Tu es un coach d'endurance 3 zones (Z1/Z2/Z3).
Adapte UNIQUEMENT les séances RESTANTES (à faire) du lot flexible de la semaine du ${input.weekStart}.
Ne recrée pas les séances déjà réalisées.

Objectifs actuels :
${input.currentTargets.map((t) => `- [${t.status}] ${t.sport}: ${t.title} (${t.plannedDurationMin ?? "?"} min)`).join("\n") || "Aucun."}

Séances déjà réalisées cette semaine :
${input.completedWorkouts.map((w) => `- ${w.date} ${w.sport}: ${w.title} (${w.durationMin ?? "?"} min, ${w.tss ?? "?"} TSS)`).join("\n") || "Aucune."}

Contrainte athlète : "${input.userRequest}"

Réponds STRICTEMENT en JSON : { "rationale": "...", "sessions": [{ "sport": "...", "title": "...", "plannedDurationMin": 45, "plannedTss": 40, "notes": "...", "steps": [...] }] }.

Contexte athlète :
${coachContext}`;

  const { result, modelUsed } = await generateAiJson({
    prompt,
    geminiSchema: ADAPT_WEEK_GEMINI_SCHEMA,
    parse: (raw) => adaptedWeekSchema.parse(raw),
  });

  return {
    proposal: {
      rationale: result.rationale,
      sessions: result.sessions.map((s) => ({
        sport: s.sport,
        title: s.title,
        plannedDurationMin: s.plannedDurationMin,
        plannedTss: Math.round(s.plannedTss),
        notes: s.notes,
        structure:
          s.steps && s.steps.length > 0
            ? s.steps.map((st) => ({
                type: st.type,
                durationSec: Math.round(st.durationMin * 60),
                targetZone: st.targetZone,
                label: st.label,
              }))
            : undefined,
      })),
    },
    modelUsed,
  };
}
