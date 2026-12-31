import type { CoachMessageRow } from "@/db/schema";

export interface StreamCoachResult {
  conversationId: string;
  userMessage: CoachMessageRow;
  assistantMessage: CoachMessageRow;
}

export async function postCoachStream(params: {
  conversationId: string | null;
  message: string;
  workoutId?: string | null;
  onToken: (delta: string) => void;
}): Promise<StreamCoachResult> {
  const res = await fetch("/api/coach/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      conversationId: params.conversationId,
      message: params.message,
      workoutId: params.workoutId ?? null,
      stream: true,
    }),
  });

  const ct = res.headers.get("content-type") ?? "";
  if (!res.ok || !res.body || !ct.includes("text/event-stream")) {
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok) return data as StreamCoachResult;
    throw new Error(data?.message ?? "Erreur Coach IA.");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let donePayload: StreamCoachResult | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      let eventName = "message";
      let dataStr = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      const payload = JSON.parse(dataStr);
      if (eventName === "token" && typeof payload.delta === "string") {
        params.onToken(payload.delta);
      } else if (eventName === "error") {
        throw new Error(payload.message ?? "Erreur de streaming Coach IA.");
      } else if (eventName === "done") {
        donePayload = payload as StreamCoachResult;
      }
    }
  }

  if (!donePayload) {
    throw new Error("Flux interrompu avant la fin de la réponse.");
  }
  return donePayload;
}
