"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Send, Sparkles } from "lucide-react";
import type { CoachConversationRow, CoachMessageRow } from "@/db/schema";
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

export function CoachChatClient({
  conversations,
  initialConversationId,
  initialMessages,
  geminiConfigured,
  geminiModel,
}: {
  conversations: CoachConversationRow[];
  initialConversationId: string | null;
  initialMessages: CoachMessageRow[];
  geminiConfigured: boolean;
  geminiModel: string;
}) {
  const router = useRouter();
  const [convId, setConvId] = React.useState<string | null>(initialConversationId);
  const [messages, setMessages] = React.useState<CoachMessageRow[]>(initialMessages);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setConvId(initialConversationId);
    setMessages(initialMessages);
  }, [initialConversationId, initialMessages]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setError(null);
    setInput("");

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
      const res = await fetch("/api/coach/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: convId, message: clean }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.message ?? "Erreur Coach Gemini.");
      }
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUser.id),
        data.userMessage,
        data.assistantMessage,
      ]);
      if (!convId && data.conversationId) {
        setConvId(data.conversationId);
        router.replace(`/coach?c=${data.conversationId}`);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur réseau.");
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUser.id));
    } finally {
      setSending(false);
    }
  }

  function handleNewChat() {
    setConvId(null);
    setMessages([]);
    setError(null);
    router.push("/coach");
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12 min-w-0 w-full">
      <Card className="md:col-span-3 p-3 min-w-0 overflow-hidden">
        <CoachSidebar
          conversations={conversations}
          activeId={convId}
          onNewChat={handleNewChat}
        />
      </Card>

      <Card className="md:col-span-9 flex flex-col min-h-[58dvh] max-h-[72dvh] md:min-h-[68dvh] md:max-h-[76dvh] min-w-0 w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-3 border-b border-border text-xs min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            <Sparkles className="h-4 w-4 shrink-0 text-[#e2cc8c]" />
            <span className="font-semibold shrink-0">Coach DataSport</span>
            <Badge variant="secondary" className="max-w-full truncate">
              {geminiModel}
            </Badge>
          </div>
          {!geminiConfigured && (
            <Link href="/settings?tab=integrations" className="text-amber-400 underline shrink-0">
              Configurer la clé API
            </Link>
          )}
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-3 min-w-0">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4 sm:py-6 min-w-0">
              <p className="text-xs text-muted-foreground text-center">
                Tes données DataSport (seuils 3 zones, PMC, séances, check-in, DEJ &amp; RED-S) sont injectées automatiquement à chaque échange.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 min-w-0">
                {QUICK_PROMPTS.map((q) => (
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
              <div
                key={m.id}
                className={`flex min-w-0 ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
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
                  {m.suggestedWorkoutJson && (
                    <SuggestedWorkoutCard workoutJson={m.suggestedWorkoutJson} />
                  )}
                  {m.modelUsed && (
                    <p className="mt-1.5 text-[10px] text-muted-foreground truncate">{m.modelUsed}</p>
                  )}
                </div>
              </div>
            ))
          )}
          {sending && (
            <p className="text-xs text-muted-foreground animate-pulse">
              Le Coach analyse tes données...
            </p>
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
