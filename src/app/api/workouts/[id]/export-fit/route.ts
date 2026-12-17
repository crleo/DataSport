import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { workouts } from "@/db/schema";
import { getOrCreateProfile, getThresholdHistory } from "@/db/queries/settings";
import { resolveThresholdsAtDate } from "@/lib/physiology/zones";
import { workoutStepsArraySchema } from "@/lib/schemas/workout";
import { encodeWorkoutToFit } from "@/lib/import/fit-workout-encoder";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const workout = await db
    .select()
    .from(workouts)
    .where(eq(workouts.id, id))
    .get();

  if (!workout) {
    return NextResponse.json({ ok: false, message: "Séance introuvable." }, { status: 404 });
  }

  const parsedSteps = workout.structureJson
    ? workoutStepsArraySchema.safeParse(JSON.parse(workout.structureJson))
    : null;

  const steps =
    parsedSteps?.success && parsedSteps.data.length > 0
      ? parsedSteps.data
      : [
          {
            type: "active" as const,
            label: workout.title,
            durationSec: workout.plannedDurationSec ?? workout.durationSec ?? 2700,
            targetZone: "Z1" as const,
          },
        ];

  const [profile, history] = await Promise.all([
    getOrCreateProfile(),
    getThresholdHistory(),
  ]);
  const thresholds = resolveThresholdsAtDate(workout.date, history, profile);
  const bytes = encodeWorkoutToFit({ workout, steps, thresholds });
  const slug = workout.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${workout.date}-${slug || "workout"}.fit"`,
    },
  });
}
