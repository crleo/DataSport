import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { getOrCreateProfile } from "@/db/queries/settings";
import { aiMealEstimateSchema, type AiMealEstimate } from "@/lib/schemas/nutrition";
import { callOpenAiCompat, extractJsonObject, streamOpenAiCompat } from "@/lib/ai/openai-compat";

export const GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
] as const;

const MEAL_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    label: {
      type: Type.STRING,
      description: "Nom court du repas en français (ex: Bol pâtes poulet brocolis).",
    },
    caloriesKcal: { type: Type.NUMBER },
    proteinG: { type: Type.NUMBER },
    carbsG: { type: Type.NUMBER },
    fatG: { type: Type.NUMBER },
    composition: { type: Type.ARRAY, items: { type: Type.STRING } },
    confidence: { type: Type.STRING, enum: ["high", "medium", "low"] },
    notes: { type: Type.STRING },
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
      "Clé API Gemini manquante. Renseigne GEMINI_API_KEY dans .env ou dans Réglages → Intégrations."
    );
  }
  const preferred =
    profile.geminiModelOverride?.trim() ||
    process.env.GEMINI_MODEL?.trim() ||
    "gemini-3.5-flash-lite";

  const models = [
    preferred,
    ...GEMINI_FALLBACK_MODELS.filter((m) => m !== preferred),
  ];
  return { ai: new GoogleGenAI({ apiKey }), models };
}

function isRetryableModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|RESOURCE_EXHAUSTED|quota|rate limit|404|not found|not supported|overloaded|503|UNAVAILABLE/i.test(
    msg
  );
}

/** Runs a Gemini generateContent call with automatic fallback across stable Flash models. */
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
    : new Error("Tous les modèles Gemini sont indisponibles.");
}

const MEAL_PROMPT =
  "Tu es un nutritionniste du sport spécialisé en endurance. Analyse le repas photographié ou décrit, détaille sa composition (ingrédients + portions estimées), estime les calories totales et les macronutriments (cohérents avec 4*P + 4*G + 9*L). Réponds strictement en JSON avec les clés : label, caloriesKcal, proteinG, carbsG, fatG, composition (tableau de strings), confidence (high|medium|low), notes.";

export async function analyzeMealText(
  description: string
): Promise<{ estimate: AiMealEstimate; modelUsed: string }> {
  const profile = await getOrCreateProfile();
  if (profile.aiProvider === "openai_compat") {
    const baseUrl =
      profile.openaiBaseUrl?.trim() ||
      process.env.OPENAI_BASE_URL?.trim() ||
      "https://api.groq.com/openai/v1";
    const model =
      profile.openaiModel?.trim() ||
      process.env.OPENAI_MODEL?.trim() ||
      "llama-3.3-70b-versatile";
    const apiKey =
      profile.openaiApiKeyOverride?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      null;
    const { text, modelUsed } = await callOpenAiCompat({
      baseUrl,
      apiKey,
      model,
      messages: [
        { role: "user", content: `${MEAL_PROMPT}\n\nDescription du repas : ${description}` },
      ],
      jsonMode: true,
    });
    return {
      estimate: aiMealEstimateSchema.parse(extractJsonObject(text)),
      modelUsed,
    };
  }

  const { result, modelUsed } = await runWithFreeTierFallback(async (ai, model) => {
    const response = await ai.models.generateContent({
      model,
      contents: `${MEAL_PROMPT}\n\nDescription du repas : ${description}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: MEAL_RESPONSE_SCHEMA,
      },
    });
    const rawText = response.text;
    if (!rawText) throw new Error("Réponse vide de Gemini.");
    return aiMealEstimateSchema.parse(extractJsonObject(rawText));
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
        responseSchema: MEAL_RESPONSE_SCHEMA,
      },
    });
    const rawText = response.text;
    if (!rawText) throw new Error("Réponse vide de Gemini Vision.");
    return aiMealEstimateSchema.parse(extractJsonObject(rawText));
  });
  return { estimate: result, modelUsed };
}

export async function generateCoachReply(params: {
  systemContext: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  userMessage: string;
}): Promise<{ text: string; modelUsed: string }> {
  const profile = await getOrCreateProfile();
  if (profile.aiProvider === "openai_compat") {
    const baseUrl =
      profile.openaiBaseUrl?.trim() ||
      process.env.OPENAI_BASE_URL?.trim() ||
      "https://api.groq.com/openai/v1";
    const model =
      profile.openaiModel?.trim() ||
      process.env.OPENAI_MODEL?.trim() ||
      "llama-3.3-70b-versatile";
    const apiKey =
      profile.openaiApiKeyOverride?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      null;
    return callOpenAiCompat({
      baseUrl,
      apiKey,
      model,
      messages: [
        { role: "system", content: params.systemContext },
        ...params.history.slice(-12),
        { role: "user", content: params.userMessage },
      ],
    });
  }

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
      config: { systemInstruction: params.systemContext },
    });
    const text = response.text?.trim();
    if (!text) throw new Error("Réponse vide du Coach Gemini.");
    return text;
  });

  return { text: result, modelUsed };
}

export async function streamCoachReply(params: {
  systemContext: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  userMessage: string;
  onToken: (delta: string) => void;
}): Promise<{ text: string; modelUsed: string }> {
  const profile = await getOrCreateProfile();
  if (profile.aiProvider === "openai_compat") {
    const baseUrl =
      profile.openaiBaseUrl?.trim() ||
      process.env.OPENAI_BASE_URL?.trim() ||
      "https://api.groq.com/openai/v1";
    const model =
      profile.openaiModel?.trim() ||
      process.env.OPENAI_MODEL?.trim() ||
      "llama-3.3-70b-versatile";
    const apiKey =
      profile.openaiApiKeyOverride?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      null;
    return streamOpenAiCompat({
      baseUrl,
      apiKey,
      model,
      messages: [
        { role: "system", content: params.systemContext },
        ...params.history.slice(-12),
        { role: "user", content: params.userMessage },
      ],
      onToken: params.onToken,
    });
  }

  const contents = [
    ...params.history.slice(-12).map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    })),
    { role: "user", parts: [{ text: params.userMessage }] },
  ];

  const { ai, models } = await resolveGeminiConfig();
  let lastError: unknown;
  for (const model of models) {
    let emittedAny = false;
    try {
      const responseStream = await ai.models.generateContentStream({
        model,
        contents,
        config: { systemInstruction: params.systemContext },
      });
      let fullText = "";
      for await (const chunk of responseStream) {
        const piece = chunk.text ?? "";
        if (piece) {
          emittedAny = true;
          fullText += piece;
          params.onToken(piece);
        }
      }
      const trimmed = fullText.trim();
      if (!trimmed) throw new Error("Réponse vide du Coach Gemini.");
      return { text: trimmed, modelUsed: model };
    } catch (err) {
      lastError = err;
      if (emittedAny || !isRetryableModelError(err)) throw err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Tous les modèles Gemini sont indisponibles.");
}
