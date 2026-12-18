import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { weeklyTargets, workouts } from "@/db/schema";
import { adaptWeekWithGemini } from "@/lib/ai/plan-generator";
import { getWeekDates } from "@/lib/date";

const bodySchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  userRequest: z.string().min(3).max(600),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "Demande d'adaptation invalide." },
        { status: 400 }
      );
    }

    const weekDates = getWeekDates(parsed.data.weekStart);
    const start = weekDates[0];
    const end = weekDates[6];

    const [targets, weekWorkouts] = await Promise.all([
      db
        .select()
        .from(weeklyTargets)
        .where(eq(weeklyTargets.weekStart, start))
        .orderBy(asc(weeklyTargets.createdAt))
        .all(),
      db
        .select()
        .from(workouts)
        .where(
          and(
            eq(workouts.status, "completed"),
            gte(workouts.date, start),
            lte(workouts.date, end)
          )
        )
        .orderBy(asc(workouts.date))
        .all(),
    ]);

    const { proposal, modelUsed } = await adaptWeekWithGemini({
      weekStart: start,
      currentTargets: targets.map((t) => ({
        sport: t.sport,
        title: t.title,
        status: t.status,
        plannedDurationMin: t.plannedDurationSec
          ? Math.round(t.plannedDurationSec / 60)
          : null,
      })),
      completedWorkouts: weekWorkouts.map((w) => ({
        sport: w.sport,
        title: w.title,
        date: w.date,
        durationMin: w.durationSec ? Math.round(w.durationSec / 60) : null,
        tss: w.tss != null ? Math.round(w.tss) : null,
      })),
      userRequest: parsed.data.userRequest,
    });

    return NextResponse.json({ ok: true, proposal, modelUsed });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de l'adaptation IA.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
