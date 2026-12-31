import { NextResponse } from "next/server";
import { and, desc, eq, like, or } from "drizzle-orm";
import { db } from "@/db";
import { racePlans, trainingPlans, workouts, workoutTemplates } from "@/db/schema";
import { SPORT_VALUES, type SportType } from "@/lib/schemas/settings";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const rawSport = searchParams.get("sport");
  const sport = SPORT_VALUES.includes(rawSport as SportType)
    ? (rawSport as SportType)
    : null;

  const pattern = q ? `%${q}%` : null;

  const workoutFilters = [];
  if (sport) workoutFilters.push(eq(workouts.sport, sport));
  if (pattern) {
    workoutFilters.push(
      or(
        like(workouts.title, pattern),
        like(workouts.notes, pattern),
        like(workouts.date, pattern)
      )
    );
  }

  const [matchedWorkouts, matchedTemplates, matchedPlans, matchedRaces] =
    await Promise.all([
      db
        .select({
          id: workouts.id,
          date: workouts.date,
          sport: workouts.sport,
          status: workouts.status,
          title: workouts.title,
          durationSec: workouts.durationSec,
          plannedDurationSec: workouts.plannedDurationSec,
          distanceM: workouts.distanceM,
          tss: workouts.tss,
        })
        .from(workouts)
        .where(workoutFilters.length > 0 ? and(...workoutFilters) : undefined)
        .orderBy(desc(workouts.date), desc(workouts.updatedAt))
        .limit(12)
        .all(),
      db
        .select({
          id: workoutTemplates.id,
          name: workoutTemplates.name,
          sport: workoutTemplates.sport,
          estimatedDurationSec: workoutTemplates.estimatedDurationSec,
        })
        .from(workoutTemplates)
        .where(
          pattern
            ? or(
                like(workoutTemplates.name, pattern),
                like(workoutTemplates.description, pattern)
              )
            : undefined
        )
        .orderBy(desc(workoutTemplates.updatedAt))
        .limit(6)
        .all(),
      db
        .select({
          id: trainingPlans.id,
          name: trainingPlans.name,
          sport: trainingPlans.sport,
          goalDate: trainingPlans.goalDate,
          status: trainingPlans.status,
        })
        .from(trainingPlans)
        .where(pattern ? like(trainingPlans.name, pattern) : undefined)
        .orderBy(desc(trainingPlans.updatedAt))
        .limit(5)
        .all(),
      db
        .select({
          id: racePlans.id,
          name: racePlans.name,
          sport: racePlans.sport,
          raceDate: racePlans.raceDate,
          distanceM: racePlans.distanceM,
        })
        .from(racePlans)
        .where(pattern ? like(racePlans.name, pattern) : undefined)
        .orderBy(desc(racePlans.updatedAt))
        .limit(5)
        .all(),
    ]);

  return NextResponse.json({
    ok: true,
    workouts: matchedWorkouts,
    templates: matchedTemplates,
    plans: matchedPlans,
    races: matchedRaces,
  });
}
