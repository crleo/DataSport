import { NextResponse } from "next/server";
import { gte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { workouts } from "@/db/schema";
import { getOrCreateProfile } from "@/db/queries/settings";
import { addDays, todayIso } from "@/lib/date";
import { computePmcSeries } from "@/lib/physiology/analytics";
import { generateLocalTrainingPlan } from "@/lib/training/local-plan-engine";
import { SPORT_VALUES } from "@/lib/schemas/settings";

const bodySchema = z.object({
  raceName: z.string().min(2).max(140),
  disciplineMode: z.enum(["run_trail", "bike", "triathlon"]).default("run_trail"),
  sport: z.enum(SPORT_VALUES).default("run"),
  goalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  durationWeeks: z.coerce.number().int().min(4).max(24).optional().nullable(),
  distanceKm: z.coerce.number().min(0.5).max(1000).optional().nullable(),
  elevationGainM: z.coerce.number().min(0).max(20000).optional().nullable(),
  location: z.string().max(120).optional().nullable(),
  triathlonFormat: z.enum(["S", "M", "L", "XL"]).optional().nullable(),
  method: z.enum(["polarized", "pyramidal", "double_threshold"]).default("polarized"),
  allowDoubleDay: z.boolean().optional(),
  volumeFocus: z.enum(["balanced", "run", "bike", "swim"]).default("balanced"),
  maxHoursPerWeek: z.coerce.number().min(2).max(30).default(7),
  sessionsPerWeek: z.coerce.number().int().min(2).max(14).optional(),
  runSessions: z.coerce.number().int().min(0).max(10).optional(),
  bikeSessions: z.coerce.number().int().min(0).max(10).optional(),
  swimSessions: z.coerce.number().int().min(0).max(10).optional(),
  strengthSessions: z.coerce.number().int().min(0).max(5).optional(),
  crossTrainSessions: z.coerce.number().int().min(0).max(6).optional(),
  crossTrainSport: z.enum(["bike", "swim", "mix"]).default("bike"),
  includeStrength: z.boolean().optional(),
  includeCrossTraining: z.boolean().optional(),
  useHistoryCalibration: z.boolean().default(true),
  isFlexible: z.boolean().default(true),
  constraints: z.string().max(600).optional(),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "Paramètres du plan invalides." },
        { status: 400 }
      );
    }

    const today = todayIso();
    const [profile, recentWorkouts] = await Promise.all([
      getOrCreateProfile(),
      db
        .select()
        .from(workouts)
        .where(gte(workouts.date, addDays(today, -90)))
        .all(),
    ]);

    const completed = recentWorkouts.filter((w) => w.status === "completed");
    const last28d = completed.filter((w) => w.date >= addDays(today, -28));
    const recentWeeklyHours =
      last28d.reduce((acc, w) => acc + (w.durationSec ?? 0), 0) / 3600 / 4;
    const recentWeeklyTss =
      last28d.reduce((acc, w) => acc + (w.tss ?? 0), 0) / 4;

    const pmc = computePmcSeries({
      workouts: completed,
      today,
      historyDays: 42,
      projectionDays: 0,
    });
    const latestPmc = pmc.series[pmc.series.length - 1];

    const draft = generateLocalTrainingPlan(
      parsed.data,
      {
        runLt1PaceSec: profile.runLt1PaceSec,
        runLt2PaceSec: profile.runLt2PaceSec,
        bikeLt1Watts: profile.bikeLt1Watts,
        bikeLt2Watts: profile.bikeLt2Watts,
        swimCssSec100m: profile.swimCssSec100m,
        runLt1Hr: profile.runLt1Hr,
        runLt2Hr: profile.runLt2Hr,
        vdot: profile.vdot,
      },
      today,
      {
        currentCtl: latestPmc?.ctl ?? 30,
        currentAtl: latestPmc?.atl ?? 30,
        recentWeeklyHours,
        recentWeeklyTss,
        workoutsLast28d: last28d.length,
      }
    );

    return NextResponse.json({
      ok: true,
      draft,
      modelUsed: `Moteur physiologique local (${parsed.data.method})`,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la génération du plan.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
