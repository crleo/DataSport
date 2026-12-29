import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import { generateAiJson } from "@/lib/ai/llm-client";
import { buildLiveCoachSystemPrompt } from "@/lib/ai/coach-context";
import type { RichPlanDraft } from "@/lib/training/plan-types";

const clampStr = (max: number) =>
  z.string().transform((s) => s.trim().slice(0, max));

const refineResponseSchema = z.object({
  planObjectiveText: clampStr(1200).refine((s) => s.length >= 10),
  methodologyExplanation: clampStr(1200).refine((s) => s.length >= 10),
  blockObjectives: z
    .array(
      z.object({
        index: z.coerce.number().int().min(0),
        objectiveText: clampStr(600),
      })
    )
    .default([]),
  sessionUpdates: z
    .array(
      z.object({
        id: z.string(),
        title: clampStr(140).optional(),
        notes: clampStr(550).optional(),
        purposeExplanation: clampStr(550).optional(),
      })
    )
    .default([]),
});

const REFINE_GEMINI_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    planObjectiveText: { type: Type.STRING },
    methodologyExplanation: { type: Type.STRING },
    blockObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          index: { type: Type.INTEGER },
          objectiveText: { type: Type.STRING },
        },
        required: ["index", "objectiveText"],
      },
    },
    sessionUpdates: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          notes: { type: Type.STRING },
          purposeExplanation: { type: Type.STRING },
        },
        required: ["id"],
      },
    },
  },
  required: ["planObjectiveText", "methodologyExplanation", "blockObjectives", "sessionUpdates"],
};

/**
 * Hybrid AI refinement layer:
 * Keeps the mathematically verified durations, TSS, dates, and 3-zone structure from the
 * local physiological engine, while asking the configured LLM (Gemini / OpenAI-compat)
 * to personalize coaching explanations, session wording, and key-session nuances.
 */
export async function refinePlanDraftWithAi(params: {
  draft: RichPlanDraft;
  constraints?: string;
}): Promise<{ draft: RichPlanDraft; modelUsed: string }> {
  const { draft, constraints } = params;
  const coachContext = await buildLiveCoachSystemPrompt();

  // Focus session refinements on key quality/long/brick sessions (max 24 to stay fast & never truncate)
  const keySessions = draft.sessions
    .filter((s) =>
      ["lt1_threshold", "lt2_threshold", "speed_vo2", "race_specific", "brick"].includes(
        s.purposeCategory
      )
    )
    .slice(0, 24);

  const prompt = `Tu es un entraîneur d'endurance expert (course, vélo, triathlon).
Un moteur physiologique vient de générer le squelette mathématique d'un plan d'entraînement pour l'athlète.
NE MODIFIE PAS les dates, durées ni TSS : ton rôle est d'enrichir la pertinence pédagogique et de personnaliser les consignes des séances clés en fonction des contraintes et du profil réel de l'athlète.

Plan : ${draft.planName} (${draft.metadata.disciplineMode}, méthode ${draft.metadata.method}, ${draft.metadata.totalWeeks} semaines, max ${draft.metadata.maxHoursPerWeek}h/sem, focus ${draft.metadata.volumeFocus}).
Zones athlète : ${draft.metadata.zoneReferenceText}
Contraintes / objectif chrono : ${constraints?.trim() || "Aucune contrainte spécifique."}

Blocs actuels :
${draft.blocks.map((b, i) => `${i}. ${b.name} (${b.phase}, ${b.startDate} -> ${b.endDate}, ~${b.targetWeeklyTss} TSS/sem)`).join("\n")}

Séances clés à affiner (conserve strictement les mêmes "id") :
${keySessions.map((s) => `- id="${s.id}" | ${s.sport} | ${s.plannedDurationMin}min | [${s.purposeCategory}] ${s.title} | notes: ${s.notes ?? ""}`).join("\n")}

Réponds STRICTEMENT en JSON valide :
{
  "planObjectiveText": "Explication personnalisée du but global du plan (3-4 phrases en français)",
  "methodologyExplanation": "Pourquoi ce modèle (${draft.metadata.method}) et cette répartition conviennent à cet objectif (2-3 phrases)",
  "blockObjectives": [{ "index": 0, "objectiveText": "Objectif pédagogique précis de ce bloc" }],
  "sessionUpdates": [{ "id": "local-0", "title": "...", "notes": "Consigne concrète avec allures/watts", "purposeExplanation": "Pourquoi cette séance est placée ici" }]
}

Contexte athlète :
${coachContext}`;

  const { result, modelUsed } = await generateAiJson({
    prompt,
    geminiSchema: REFINE_GEMINI_SCHEMA,
    parse: (raw) => refineResponseSchema.parse(raw),
  });

  const updateMap = new Map(result.sessionUpdates.map((u) => [u.id, u]));
  const blockMap = new Map(result.blockObjectives.map((b) => [b.index, b.objectiveText]));

  const nextDraft: RichPlanDraft = {
    ...draft,
    metadata: {
      ...draft.metadata,
      planObjectiveText: result.planObjectiveText,
      methodologyExplanation: result.methodologyExplanation,
    },
    blocks: draft.blocks.map((b, idx) => ({
      ...b,
      objectiveText: blockMap.get(idx) ?? b.objectiveText,
    })),
    sessions: draft.sessions.map((s) => {
      const upd = updateMap.get(s.id);
      if (!upd) return s;
      return {
        ...s,
        title: upd.title?.trim() || s.title,
        notes: upd.notes?.trim() || s.notes,
        purposeExplanation: upd.purposeExplanation?.trim() || s.purposeExplanation,
      };
    }),
  };

  return { draft: nextDraft, modelUsed };
}
