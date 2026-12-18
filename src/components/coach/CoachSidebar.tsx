"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageSquare, Plus, Trash2 } from "lucide-react";
import type { CoachConversationRow } from "@/db/schema";
import { deleteConversationAction } from "@/actions/coach";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function CoachSidebar({
  conversations,
  activeId,
  onNewChat,
}: {
  conversations: CoachConversationRow[];
  activeId: string | null;
  onNewChat: () => void;
}) {
  const router = useRouter();

  async function onDelete(e: React.MouseEvent, id: string) {
    e.preventDefault();
    e.stopPropagation();
    await deleteConversationAction(id);
    if (activeId === id) router.push("/coach");
    router.refresh();
  }

  return (
    <div className="space-y-2 min-w-0 w-full">
      <Button variant="outline" size="sm" className="w-full justify-start" onClick={onNewChat}>
        <Plus className="h-3.5 w-3.5 shrink-0" />
        Nouvelle discussion
      </Button>

      <div className="space-y-1 max-h-40 md:max-h-[60dvh] overflow-y-auto overflow-x-hidden min-w-0">
        {conversations.length === 0 ? (
          <p className="text-[11px] text-muted-foreground px-2 py-3">
            Aucune discussion enregistrée.
          </p>
        ) : (
          conversations.map((c) => (
            <Link
              key={c.id}
              href={`/coach?c=${c.id}`}
              className={cn(
                "group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors min-w-0 overflow-hidden",
                c.id === activeId
                  ? "bg-secondary text-foreground font-medium"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{c.title}</span>
              </span>
              <button
                type="button"
                onClick={(e) => void onDelete(e, c.id)}
                className="opacity-70 md:opacity-0 md:group-hover:opacity-100 p-1 hover:text-destructive cursor-pointer shrink-0"
                aria-label="Supprimer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
