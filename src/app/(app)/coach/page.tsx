import { getCoachPageData } from "@/db/queries/coach";
import { CoachChatClient } from "@/components/coach/CoachChatClient";

export const dynamic = "force-dynamic";

export default async function CoachPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const params = await searchParams;
  const data = await getCoachPageData(params.c);

  return (
    <div className="space-y-4 min-w-0 max-w-full overflow-x-hidden">
      <h1 className="text-lg font-bold tracking-tight">Coach IA</h1>
      <CoachChatClient
        conversations={data.conversations}
        initialConversationId={data.activeConversationId}
        initialMessages={data.messages}
        geminiConfigured={data.geminiConfigured}
        geminiModel={data.geminiModel}
      />
    </div>
  );
}
