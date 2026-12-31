import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { coachConversations, coachMessages } from "@/db/schema";
import {
  buildLiveCoachSystemPrompt,
  extractSuggestedWorkout,
} from "@/lib/ai/coach-context";
import { generateCoachReply, streamCoachReply } from "@/lib/ai/gemini-client";

export const dynamic = "force-dynamic";

const chatSchema = z.object({
  conversationId: z.string().optional().nullable(),
  message: z.string().min(1, "Message requis.").max(3000),
  workoutId: z.string().optional().nullable(),
  stream: z.boolean().optional(),
});

function sseEvent(event: string, data: unknown): Uint8Array {
  return new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const parsed = chatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message ?? "Requête invalide." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    let conversationId = parsed.data.conversationId || null;

    if (!conversationId) {
      conversationId = crypto.randomUUID();
      const title =
        parsed.data.message.trim().slice(0, 60) +
        (parsed.data.message.trim().length > 60 ? "…" : "");
      await db
        .insert(coachConversations)
        .values({ id: conversationId, title, createdAt: now, updatedAt: now })
        .run();
    }

    const existingHistory = await db
      .select()
      .from(coachMessages)
      .where(eq(coachMessages.conversationId, conversationId))
      .orderBy(asc(coachMessages.createdAt))
      .all();

    const userMsg = {
      id: crypto.randomUUID(),
      conversationId,
      role: "user" as const,
      content: parsed.data.message.trim(),
      suggestedWorkoutJson: null,
      modelUsed: null,
      createdAt: now,
    };
    await db.insert(coachMessages).values(userMsg).run();

    const systemContext = await buildLiveCoachSystemPrompt({
      workoutId: parsed.data.workoutId ?? null,
    });
    const historyPayload = existingHistory.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const wantsStream =
      parsed.data.stream === true ||
      (request.headers.get("accept") ?? "").includes("text/event-stream");

    if (!wantsStream) {
      const { text, modelUsed } = await generateCoachReply({
        systemContext,
        history: historyPayload,
        userMessage: userMsg.content,
      });

      const { cleanText, workout } = extractSuggestedWorkout(text);
      const replyTime = new Date().toISOString();
      const assistantMsg = {
        id: crypto.randomUUID(),
        conversationId,
        role: "assistant" as const,
        content: cleanText,
        suggestedWorkoutJson: workout ? JSON.stringify(workout) : null,
        modelUsed,
        createdAt: replyTime,
      };

      await db.insert(coachMessages).values(assistantMsg).run();
      await db
        .update(coachConversations)
        .set({ updatedAt: replyTime })
        .where(eq(coachConversations.id, conversationId))
        .run();

      return NextResponse.json({
        ok: true,
        conversationId,
        userMessage: userMsg,
        assistantMessage: assistantMsg,
      });
    }

    const convId = conversationId;
    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          controller.enqueue(
            sseEvent("meta", { conversationId: convId, userMessage: userMsg })
          );
          const { text, modelUsed } = await streamCoachReply({
            systemContext,
            history: historyPayload,
            userMessage: userMsg.content,
            onToken(delta) {
              controller.enqueue(sseEvent("token", { delta }));
            },
          });

          const { cleanText, workout } = extractSuggestedWorkout(text);
          const replyTime = new Date().toISOString();
          const assistantMsg = {
            id: crypto.randomUUID(),
            conversationId: convId,
            role: "assistant" as const,
            content: cleanText,
            suggestedWorkoutJson: workout ? JSON.stringify(workout) : null,
            modelUsed,
            createdAt: replyTime,
          };

          await db.insert(coachMessages).values(assistantMsg).run();
          await db
            .update(coachConversations)
            .set({ updatedAt: replyTime })
            .where(eq(coachConversations.id, convId))
            .run();

          controller.enqueue(
            sseEvent("done", {
              ok: true,
              conversationId: convId,
              userMessage: userMsg,
              assistantMessage: assistantMsg,
            })
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : "Erreur Coach IA.";
          controller.enqueue(sseEvent("error", { message }));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur Coach Gemini.";
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}
