import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { weeklyTargets, workouts } from "@/db/schema";
import { adaptWeekWithAi } from "@/lib/ai/plan-generator";
import { adaptWeekLocally } from "@/lib/training/local-plan-engine";
import { getWeekDates } from "@/lib/date";
import type { WorkoutStep } from "@/lib/schemas/workout";

const bodySchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mode: z.enum(["local", "ai"]).default("local"),
  preset: z.enum(["busy", "fatigue", "more_time", "cross_train"]).optional(),
  userRequest: z.string().max(600).optional(),
});

function parseStructure(json: string | null): WorkoutStep[] | undefined {
  if (!json) return undefined;
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as WorkoutStep[]) : undefined;
  } catch {
    return undefined;
  }
}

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

    const targets = await db
      .select()
      .from(weeklyTargets)
      .where(eq(weeklyTargets.weekStart, start))
      .orderBy(asc(weeklyTargets.createdAt))
      .all();

    if (parsed.data.mode === "local") {
      const pendingTargets = targets
        .filter((t) => t.status === "pending")
        .map((t) => ({
          sport: t.sport,
          title: t.title,
          plannedDurationMin: t.plannedDurationSec
            ? Math.round(t.plannedDurationSec / 60)
            : 45,
          plannedTss: t.plannedTss != null ? Math.round(t.plannedTss) : 40,
          notes: t.notes,
          structure: parseStructure(t.structureJson),
        }));

      const proposal = adaptWeekLocally({
        preset: parsed.data.preset ?? "busy",
        pendingTargets,
      });
      return NextResponse.json({
        ok: true,
        proposal,
        modelUsed: "Moteur local",
      });
    }

    if (!parsed.data.userRequest || parsed.data.userRequest.trim().length < 3) {
      return NextResponse.json(
        { ok: false, message: "Indique une consigne pour l'adaptation IA." },
        { status: 400 }
      );
    }

    const weekWorkouts = await db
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
      .all();

    const { proposal, modelUsed } = await adaptWeekWithAi({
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
      userRequest: parsed.data.userRequest.trim(),
    });

    return NextResponse.json({ ok: true, proposal, modelUsed });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de l'adaptation.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
