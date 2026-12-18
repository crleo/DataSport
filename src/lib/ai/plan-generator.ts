import { Type } from "@google/genai";
import { z } from "zod";
import { runWithFreeTierFallback } from "@/lib/ai/gemini-client";
import { buildLiveCoachSystemPrompt } from "@/lib/ai/coach-context";
import { addDays, diffDays, getWeekDates, todayIso } from "@/lib/date";
import type { RaceCatalogItem, RaceCategory } from "@/lib/race/race-catalog";
import { SPORT_VALUES, type SportType } from "@/lib/schemas/settings";
import type { WorkoutStep } from "@/lib/schemas/workout";

// --- 1. Live Race Search via Gemini + Google Search Grounding ---

const webRaceSchema = z.object({
  name: z.string().min(2),
  sport: z.enum(SPORT_VALUES).catch("run"),
  category: z.enum(["10k", "semi", "marathon", "trail", "cyclo", "triathlon"]).catch("marathon"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  location: z.string().default(""),
  country: z.string().default("France"),
  distanceKm: z.coerce.number().min(1).max(1000).catch(21.1),
  elevationGainM: z.coerce.number().min(0).max(20000).catch(0),
  notes: z.string().optional(),
});

function extractJsonArray(raw: string): unknown[] {
  const cleaned = raw.replace(/```json\s*/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return [];
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function searchRacesWithGemini(params: {
  query: string;
  sport?: SportType | "all";
}): Promise<{ races: RaceCatalogItem[]; modelUsed: string }> {
  const today = todayIso();
  const sportHint =
    params.sport && params.sport !== "all" ? `Discipline souhaitée : ${params.sport}.` : "";
  const prompt = `Aujourd'hui nous sommes le ${today}.
Recherche les prochaines éditions réelles de courses d'endurance correspondant à : "${params.query}". ${sportHint}
Retourne STRICTEMENT un tableau JSON (max 6 éléments) sans texte autour, chaque objet ayant les clés exactes :
- "name" (string)
- "sport" ("run" | "bike" | "swim" | "other")
- "category" ("10k" | "semi" | "marathon" | "trail" | "cyclo" | "triathlon")
- "date" ("YYYY-MM-DD", prochaine édition >= ${today})
- "location" (ville)
- "country" (pays)
- "distanceKm" (number)
- "elevationGainM" (number)
- "notes" (string courte optionnelle, ex: profil parcours)`;

  const { result, modelUsed } = await runWithFreeTierFallback(async (ai, model) => {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
      return response.text ?? "";
    } catch {
      // Fallback without search tool if model/tier rejects googleSearch
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });
      return response.text ?? "";
    }
  });

  const rawItems = extractJsonArray(result);
  const races: RaceCatalogItem[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const parsed = webRaceSchema.safeParse(rawItems[i]);
    if (!parsed.success) continue;
    const d = parsed.data;
    races.push({
      id: `web-${i}-${d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}`,
      name: d.name,
      sport: d.sport,
      category: d.category as RaceCategory,
      date: d.date,
      location: d.location || "—",
      country: d.country || "France",
      distanceKm: Math.round(d.distanceKm * 10) / 10,
      elevationGainM: Math.round(d.elevationGainM),
      notes: d.notes,
      source: "web",
    });
  }

  return { races, modelUsed };
}

// --- 2. Structured Training Plan Generation via Gemini ---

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
  summary: z.string().max(500).default(""),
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

const PLAN_JSON_SCHEMA = {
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

export async function generateTrainingPlanWithGemini(input: {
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
  const totalWeeks = Math.min(12, Math.max(2, rawWeeks));
  const startMonday =
    rawWeeks > totalWeeks
      ? addDays(getWeekDates(input.goalDate)[0], -(totalWeeks - 1) * 7)
      : thisMonday;

  const coachContext = await buildLiveCoachSystemPrompt();
  const prompt = `Tu es un entraîneur d'endurance expert (modèle polarisé 3 zones Z1 < LT1, Z2 LT1-LT2, Z3 > LT2).
Construis un plan d'entraînement progressif et réaliste de ${totalWeeks} semaines (weekIndex de 0 à ${totalWeeks - 1}, la dernière semaine ${totalWeeks - 1} étant l'affûtage jusqu'à la course le ${input.goalDate}).

Course cible : ${input.raceName} (${input.sport}${input.distanceKm ? `, ${input.distanceKm} km` : ""}${input.elevationGainM ? `, ${input.elevationGainM}m D+` : ""}${input.location ? `, ${input.location}` : ""}).
Contraintes athlète :
- Environ ${input.sessionsPerWeek} séances/semaine, max ${input.maxHoursPerWeek} h/semaine.
- Renforcement musculaire : ${input.includeStrength ? "oui (1 séance/sem max, hors semaine d'affûtage)" : "non"}.
- Entraînement croisé vélo/natation : ${input.includeCrossTraining ? "oui si pertinent" : "privilégier la discipline cible"}.
- Format : ${input.isFlexible ? "lots de séances flexibles par semaine (pas de jour imposé)" : "séances planifiées sur la semaine"}.
${input.constraints ? `- Précisions perso : ${input.constraints}` : ""}

Règles strictes :
- Respecte la polarisation (~75-80 % Z1, progression douce de charge, semaine de récupération toutes les 3-4 semaines, affûtage net sur la dernière semaine).
- Pour chaque séance, fournis 2 à 5 blocs "steps" cohérents (warmup/active/recovery/cooldown) dont la somme approxime plannedDurationMin.
- Réponds STRICTEMENT en JSON conforme au schéma.

Contexte physiologique actuel de l'athlète :
${coachContext}`;

  const { result, modelUsed } = await runWithFreeTierFallback(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: PLAN_JSON_SCHEMA,
      },
    });
    const raw = response.text;
    if (!raw) throw new Error("Réponse vide de Gemini.");
    return generatedPlanSchema.parse(JSON.parse(raw));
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

// --- 3. Weekly Re-Adaptation via Gemini ---

const adaptedWeekSchema = z.object({
  rationale: z.string().max(400).default(""),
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

const ADAPT_WEEK_SCHEMA = {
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

export async function adaptWeekWithGemini(input: {
  weekStart: string;
  currentTargets: Array<{ sport: SportType; title: string; status: string; plannedDurationMin: number | null }>;
  completedWorkouts: Array<{ sport: SportType; title: string; date: string; durationMin: number | null; tss: number | null }>;
  userRequest: string;
}): Promise<{ proposal: AdaptedWeekProposal; modelUsed: string }> {
  const coachContext = await buildLiveCoachSystemPrompt();
  const prompt = `Tu es un coach d'endurance 3 zones (Z1/Z2/Z3).
Adapte UNIQUEMENT les séances RESTANTES (à faire) du lot flexible de la semaine du ${input.weekStart}.
Ne recrée pas les séances déjà réalisées ci-dessous.

Objectifs actuels de la semaine :
${input.currentTargets.map((t) => `- [${t.status}] ${t.sport}: ${t.title} (${t.plannedDurationMin ?? "?"} min)`).join("\n") || "Aucun objectif initial."}

Séances déjà réalisées cette semaine :
${input.completedWorkouts.map((w) => `- ${w.date} ${w.sport}: ${w.title} (${w.durationMin ?? "?"} min, ${w.tss ?? "?"} TSS)`).join("\n") || "Aucune encore."}

Demande / contrainte de l'athlète : "${input.userRequest}"

Propose un nouveau lot de séances restantes adapté à sa fatigue actuelle et son emploi du temps.
Réponds STRICTEMENT en JSON conforme au schéma.

Contexte athlète :
${coachContext}`;

  const { result, modelUsed } = await runWithFreeTierFallback(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: ADAPT_WEEK_SCHEMA,
      },
    });
    const raw = response.text;
    if (!raw) throw new Error("Réponse vide de Gemini.");
    return adaptedWeekSchema.parse(JSON.parse(raw));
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
