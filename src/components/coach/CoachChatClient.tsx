"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Send, Sparkles, X } from "lucide-react";
import type { CoachConversationRow, CoachMessageRow } from "@/db/schema";
import { postCoachStream } from "@/lib/coach/stream-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { CoachSidebar } from "./CoachSidebar";
import { CoachMarkdown } from "./CoachMarkdown";
import { SuggestedWorkoutCard } from "./SuggestedWorkoutCard";

const QUICK_PROMPTS = [
  "Fais mon bilan des 7 derniers jours (charge, 3 zones, récupération) et propose 3 ajustements.",
  "Audite mon bilan calorique DEJ et mon risque RED-S cette semaine.",
  "Propose-moi ma prochaine séance clé adaptée à ma fatigue actuelle (avec bloc séance à ajouter au calendrier).",
  "Analyse ma polarisation 3 zones et mon niveau de fraîcheur TSB / ACWR.",
];

export interface FocusedCoachWorkout {
  id: string;
  title: string;
  date: string;
  sportLabel: string;
}

export function CoachChatClient({
  conversations,
  initialConversationId,
  initialMessages,
  geminiConfigured,
  geminiModel,
  focusedWorkout: initialFocused = null,
}: {
  conversations: CoachConversationRow[];
  initialConversationId: string | null;
  initialMessages: CoachMessageRow[];
  geminiConfigured: boolean;
  geminiModel: string;
  focusedWorkout?: FocusedCoachWorkout | null;
}) {
  const router = useRouter();
  const [convId, setConvId] = React.useState<string | null>(initialConversationId);
  const [messages, setMessages] = React.useState<CoachMessageRow[]>(initialMessages);
  const [focusedWorkout, setFocusedWorkout] = React.useState<FocusedCoachWorkout | null>(initialFocused);
  const [streamingText, setStreamingText] = React.useState("");
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setConvId(initialConversationId);
    setMessages(initialMessages);
    setFocusedWorkout(initialFocused);
  }, [initialConversationId, initialMessages, initialFocused]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, streamingText, sending]);

  const prompts = focusedWorkout
    ? [
        `Analyse en détail ma séance "${focusedWorkout.title}" (${focusedWorkout.date}) : points forts, dérive cardiaque/durabilité et axes de progrès.`,
        `Mes splits et mon intensité sur "${focusedWorkout.title}" sont-ils cohérents avec mes seuils 3 zones ?`,
        `À partir de cette séance, propose-moi la prochaine séance de progression à ajouter au calendrier.`,
        `Quelle récupération et nutrition péri-effort me conseilles-tu après "${focusedWorkout.title}" ?`,
      ]
    : QUICK_PROMPTS;

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setError(null);
    setInput("");
    setStreamingText("");

    const optimisticUser: CoachMessageRow = {
      id: `tmp-${Date.now()}`,
      conversationId: convId ?? "new",
      role: "user",
      content: clean,
      suggestedWorkoutJson: null,
      modelUsed: null,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    try {
      const data = await postCoachStream({
        conversationId: convId,
        message: clean,
        workoutId: focusedWorkout?.id ?? null,
        onToken: (delta) => setStreamingText((prev) => prev + delta),
      });
      setStreamingText("");
      setMessages((prev) => [...prev.filter((m) => m.id !== optimisticUser.id), data.userMessage, data.assistantMessage]);
      if (!convId && data.conversationId) {
        setConvId(data.conversationId);
        router.replace(`/coach?c=${data.conversationId}`);
      }
      router.refresh();
    } catch (e) {
      setStreamingText("");
      setError(e instanceof Error ? e.message : "Erreur réseau.");
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
    } finally {
      setSending(false);
    }
  }

  function handleNewChat() {
    setConvId(null);
    setMessages([]);
    setFocusedWorkout(null);
    setError(null);
    router.push("/coach");
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12 min-w-0 w-full">
      <Card className="md:col-span-3 p-3 min-w-0 overflow-hidden">
        <CoachSidebar conversations={conversations} activeId={convId} onNewChat={handleNewChat} />
      </Card>

      <Card className="md:col-span-9 flex flex-col min-h-[58dvh] max-h-[72dvh] md:min-h-[68dvh] md:max-h-[76dvh] min-w-0 w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-3 border-b border-border text-xs min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <Sparkles className="h-4 w-4 shrink-0 text-[#e2cc8c]" />
            <span className="font-semibold shrink-0">Coach DataSport</span>
            <Badge variant="secondary" className="max-w-full truncate">{geminiModel}</Badge>
          </div>
          {!geminiConfigured && (
            <Link href="/settings?tab=integrations" className="text-amber-400 underline shrink-0">
              Configurer la clé API
            </Link>
          )}
        </div>

        {focusedWorkout && (
          <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-[#c4b5fd]/30 bg-[#c4b5fd]/10 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Activity className="h-3.5 w-3.5 text-[#c4b5fd] shrink-0" />
              <span className="truncate">
                Contexte séance : <strong>{focusedWorkout.title}</strong> ({focusedWorkout.sportLabel} · {focusedWorkout.date})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFocusedWorkout(null)}
              className="text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
              aria-label="Retirer le contexte séance"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-3 min-w-0">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4 sm:py-6 min-w-0">
              <p className="text-xs text-muted-foreground text-center">
                Tes données DataSport (seuils 3 zones, PMC, séances, check-in, douleurs, DEJ &amp; RED-S) sont injectées automatiquement.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 min-w-0">
                {prompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendMessage(q)}
                    className="min-w-0 w-full rounded-xl border border-border bg-secondary/40 p-3 text-left text-xs break-words hover:bg-secondary transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex min-w-0 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[92%] sm:max-w-[88%] min-w-0 overflow-hidden rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "bg-foreground text-background"
                      : "bg-secondary/70 text-foreground border border-border"
                  }`}
                >
                  {m.role === "assistant" ? (
                    <CoachMarkdown content={m.content} />
                  ) : (
                    <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.content}</p>
                  )}
                  {m.suggestedWorkoutJson && <SuggestedWorkoutCard workoutJson={m.suggestedWorkoutJson} />}
                  {m.modelUsed && <p className="mt-1.5 text-[10px] text-muted-foreground truncate">{m.modelUsed}</p>}
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="flex justify-start min-w-0">
              <div className="max-w-[92%] sm:max-w-[88%] min-w-0 overflow-hidden rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed bg-secondary/70 text-foreground border border-border">
                {streamingText ? (
                  <CoachMarkdown content={streamingText} />
                ) : (
                  <p className="text-muted-foreground animate-pulse">Le Coach analyse tes données...</p>
                )}
              </div>
            </div>
          )}
          {error && <p className="text-xs text-destructive break-words">{error}</p>}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-2.5 sm:p-3 border-t border-border flex gap-2 items-end min-w-0"
        >
          <Textarea
            rows={2}
            className="min-w-0 flex-1 min-h-[44px] max-h-28 text-base md:text-xs resize-none"
            placeholder="Pose une question sur ta charge, ta récupération, ta nutrition ou demande une séance..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
          />
          <Button type="submit" size="icon" className="shrink-0" disabled={sending || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </Card>
    </div>
  );
}
