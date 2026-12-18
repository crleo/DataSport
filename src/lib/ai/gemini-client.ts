import { GoogleGenAI, Type } from "@google/genai";
import { getOrCreateProfile } from "@/db/queries/settings";
import { aiMealEstimateSchema, type AiMealEstimate } from "@/lib/schemas/nutrition";

const FALLBACK_FREE_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
] as const;

const MEAL_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    label: {
      type: Type.STRING,
      description: "Nom court du repas en français (ex: Bol pâtes poulet brocolis).",
    },
    caloriesKcal: {
      type: Type.NUMBER,
      description: "Estimation totale en kilocalories (kcal).",
    },
    proteinG: {
      type: Type.NUMBER,
      description: "Protéines estimées en grammes.",
    },
    carbsG: {
      type: Type.NUMBER,
      description: "Glucides estimés en grammes.",
    },
    fatG: {
      type: Type.NUMBER,
      description: "Lipides estimés en grammes.",
    },
    composition: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Liste courte des ingrédients et portions estimées (ex: '150g poulet grillé').",
    },
    confidence: {
      type: Type.STRING,
      enum: ["high", "medium", "low"],
      description: "Niveau de confiance de l'estimation.",
    },
    notes: {
      type: Type.STRING,
      description: "Brève explication nutritionnelle en français.",
    },
  },
  required: [
    "label",
    "caloriesKcal",
    "proteinG",
    "carbsG",
    "fatG",
    "composition",
    "confidence",
    "notes",
  ],
};

async function resolveGeminiConfig(): Promise<{
  ai: GoogleGenAI;
  models: string[];
}> {
  const profile = await getOrCreateProfile();
  const apiKey =
    profile.geminiApiKeyOverride?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "Clé API Gemini manquante. Renseignez GEMINI_API_KEY dans .env ou dans Réglages → Intégrations."
    );
  }
  const preferred =
    profile.geminiModelOverride?.trim() ||
    process.env.GEMINI_MODEL?.trim() ||
    "gemini-3.8-flash";

  const models = [
    preferred,
    ...FALLBACK_FREE_MODELS.filter((m) => m !== preferred),
  ];
  return { ai: new GoogleGenAI({ apiKey }), models };
}

function isRetryableModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|RESOURCE_EXHAUSTED|quota|rate limit|404|not found|overloaded|503/i.test(
    msg
  );
}

/** Runs a Gemini generateContent call with automatic fallback across Free Tier models. */
export async function runWithFreeTierFallback<T>(
  executor: (ai: GoogleGenAI, model: string) => Promise<T>
): Promise<{ result: T; modelUsed: string }> {
  const { ai, models } = await resolveGeminiConfig();
  let lastError: unknown;
  for (const model of models) {
    try {
      const result = await executor(ai, model);
      return { result, modelUsed: model };
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) throw err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Tous les modèles Gemini Free Tier sont indisponibles.");
}

const MEAL_PROMPT =
  "Tu es un nutritionniste du sport spécialisé en endurance. Analyse le repas photographié ou décrit, détaille sa composition (ingrédients + portions estimées), estime les calories totales et les macronutriments (cohérents avec 4*P + 4*G + 9*L). Réponds strictement en JSON.";

export async function analyzeMealText(
  description: string
): Promise<{ estimate: AiMealEstimate; modelUsed: string }> {
  const { result, modelUsed } = await runWithFreeTierFallback(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: `${MEAL_PROMPT}\n\nDescription du repas : ${description}`,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: MEAL_RESPONSE_SCHEMA,
      },
    });
    const rawText = response.text;
    if (!rawText) throw new Error("Réponse vide de Gemini.");
    return aiMealEstimateSchema.parse(JSON.parse(rawText));
  });
  return { estimate: result, modelUsed };
}

export async function analyzeMealPhoto(params: {
  base64Data: string;
  mimeType: string;
  contextNote?: string;
}): Promise<{ estimate: AiMealEstimate; modelUsed: string }> {
  const prompt = params.contextNote
    ? `${MEAL_PROMPT}\n\nPrécision de l'athlète : ${params.contextNote}`
    : MEAL_PROMPT;

  const { result, modelUsed } = await runWithFreeTierFallback(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.base64Data,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: MEAL_RESPONSE_SCHEMA,
      },
    });
    const rawText = response.text;
    if (!rawText) throw new Error("Réponse vide de Gemini Vision.");
    return aiMealEstimateSchema.parse(JSON.parse(rawText));
  });
  return { estimate: result, modelUsed };
}

export async function generateCoachReply(params: {
  systemContext: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  userMessage: string;
}): Promise<{ text: string; modelUsed: string }> {
  const contents = [
    ...params.history.slice(-12).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    { role: "user", parts: [{ text: params.userMessage }] },
  ];

  const { result, modelUsed } = await runWithFreeTierFallback(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: params.systemContext,
      },
    });
    const text = response.text?.trim();
    if (!text) throw new Error("Réponse vide du Coach Gemini.");
    return text;
  });

  return { text: result, modelUsed };
}
