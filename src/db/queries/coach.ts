import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  coachConversations,
  coachMessages,
  type CoachConversationRow,
  type CoachMessageRow,
} from "@/db/schema";
import { getIntegrationsStatus } from "./settings";

export interface CoachPageData {
  conversations: CoachConversationRow[];
  activeConversationId: string | null;
  messages: CoachMessageRow[];
  geminiConfigured: boolean;
  geminiModel: string;
}

export async function getCoachPageData(
  conversationIdParam?: string
): Promise<CoachPageData> {
  const [conversations, integrations] = await Promise.all([
    db
      .select()
      .from(coachConversations)
      .orderBy(desc(coachConversations.updatedAt))
      .all(),
    getIntegrationsStatus(),
  ]);

  const activeConversationId =
    conversationIdParam && conversations.some((c) => c.id === conversationIdParam)
      ? conversationIdParam
      : (conversations[0]?.id ?? null);

  const messages = activeConversationId
    ? await db
        .select()
        .from(coachMessages)
        .where(eq(coachMessages.conversationId, activeConversationId))
        .orderBy(asc(coachMessages.createdAt))
        .all()
    : [];

  const isOpenAi = integrations.aiProvider === "openai_compat";

  return {
    conversations,
    activeConversationId,
    messages,
    geminiConfigured: isOpenAi
      ? integrations.openaiConfigured
      : integrations.geminiConfigured,
    geminiModel: isOpenAi ? integrations.openaiModel : integrations.geminiModel,
  };
}
