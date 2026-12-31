import { eq } from "drizzle-orm";
import { db } from "@/db";
import { workouts } from "@/db/schema";
import { getCoachPageData } from "@/db/queries/coach";
import { SPORT_LABELS } from "@/lib/schemas/settings";
import { CoachChatClient, type FocusedCoachWorkout } from "@/components/coach/CoachChatClient";

export const dynamic = "force-dynamic";

export default async function CoachPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; workoutId?: string }>;
}) {
  const params = await searchParams;
  const [data, focusedRow] = await Promise.all([
    getCoachPageData(params.workoutId ? undefined : params.c),
    params.workoutId
      ? db.select().from(workouts).where(eq(workouts.id, params.workoutId)).get()
      : Promise.resolve(undefined),
  ]);

  const focusedWorkout: FocusedCoachWorkout | null = focusedRow
    ? {
        id: focusedRow.id,
        title: focusedRow.title,
        date: focusedRow.date,
        sportLabel: SPORT_LABELS[focusedRow.sport],
      }
    : null;

  return (
    <div className="space-y-4 min-w-0 max-w-full overflow-x-hidden">
      <h1 className="text-lg font-bold tracking-tight">Coach IA</h1>
      <CoachChatClient
        conversations={data.conversations}
        initialConversationId={focusedWorkout ? null : data.activeConversationId}
        initialMessages={focusedWorkout ? [] : data.messages}
        geminiConfigured={data.geminiConfigured}
        geminiModel={data.geminiModel}
        focusedWorkout={focusedWorkout}
      />
    </div>
  );
}
