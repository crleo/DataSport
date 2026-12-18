import type { Schema } from "@google/genai";
import { getOrCreateProfile } from "@/db/queries/settings";
import { runWithFreeTierFallback } from "@/lib/ai/gemini-client";
import { callOpenAiCompat, extractJsonObject } from "@/lib/ai/openai-compat";

export { extractJsonObject };

export async function generateAiJson<T>(params: {
  prompt: string;
  systemInstruction?: string;
  geminiSchema?: Schema;
  parse: (raw: unknown) => T;
}): Promise<{ result: T; modelUsed: string }> {
  const profile = await getOrCreateProfile();
  const provider =
    profile.aiProvider ??
    (process.env.AI_PROVIDER === "openai_compat" ? "openai_compat" : "gemini");

  if (provider === "openai_compat") {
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

    const messages: Array<{ role: "system" | "user"; content: string }> = [];
    if (params.systemInstruction) {
      messages.push({ role: "system", content: params.systemInstruction });
    }
    messages.push({ role: "user", content: params.prompt });

    const { text, modelUsed } = await callOpenAiCompat({
      baseUrl,
      apiKey,
      model,
      messages,
      jsonMode: true,
    });
    return { result: params.parse(extractJsonObject(text)), modelUsed };
  }

  return runWithFreeTierFallback(async (ai, model) => {
    let rawText = "";
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.prompt,
        config: {
          ...(params.systemInstruction
            ? { systemInstruction: params.systemInstruction }
            : {}),
          responseMimeType: "application/json",
          ...(params.geminiSchema ? { responseSchema: params.geminiSchema } : {}),
        },
      });
      rawText = response.text ?? "";
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/400|INVALID_ARGUMENT|schema/i.test(msg)) {
        const fallbackRes = await ai.models.generateContent({
          model,
          contents: params.prompt,
          config: {
            ...(params.systemInstruction
              ? { systemInstruction: params.systemInstruction }
              : {}),
            responseMimeType: "application/json",
          },
        });
        rawText = fallbackRes.text ?? "";
      } else {
        throw err;
      }
    }
    if (!rawText) throw new Error("Réponse vide de Gemini.");
    return params.parse(extractJsonObject(rawText));
  });
}

export async function generateAiChatReply(params: {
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
      jsonMode: false,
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
