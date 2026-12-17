"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { coachConversations } from "@/db/schema";
import { importCoachWorkoutAction } from "./workouts";

export async function deleteConversationAction(id: string) {
  await db
    .delete(coachConversations)
    .where(eq(coachConversations.id, id))
    .run();
  revalidatePath("/coach");
  return { ok: true };
}

export async function applySuggestedWorkoutAction(workoutJson: string) {
  return importCoachWorkoutAction(workoutJson);
}
