import { NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateProfile } from "@/db/queries/settings";
import { generateTrainingPlanWithAi } from "@/lib/ai/plan-generator";
import { generateLocalTrainingPlan } from "@/lib/training/local-plan-engine";
import { SPORT_VALUES } from "@/lib/schemas/settings";

const bodySchema = z.object({
  engine: z.enum(["local", "ai"]).default("local"),
  raceName: z.string().min(2).max(140),
  sport: z.enum(SPORT_VALUES),
  goalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  distanceKm: z.coerce.number().min(0.5).max(1000).optional().nullable(),
  elevationGainM: z.coerce.number().min(0).max(20000).optional().nullable(),
  location: z.string().max(120).optional().nullable(),
  sessionsPerWeek: z.coerce.number().int().min(2).max(10).default(4),
  maxHoursPerWeek: z.coerce.number().min(2).max(25).default(7),
  includeStrength: z.boolean().default(true),
  includeCrossTraining: z.boolean().default(false),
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

    if (parsed.data.engine === "local") {
      const profile = await getOrCreateProfile();
      const draft = generateLocalTrainingPlan(parsed.data, {
        runLt1PaceSec: profile.runLt1PaceSec,
        runLt2PaceSec: profile.runLt2PaceSec,
        bikeLt1Watts: profile.bikeLt1Watts,
        bikeLt2Watts: profile.bikeLt2Watts,
        swimCssSec100m: profile.swimCssSec100m,
      });
      return NextResponse.json({
        ok: true,
        draft,
        modelUsed: "Moteur local (3 zones)",
      });
    }

    const { draft, modelUsed } = await generateTrainingPlanWithAi(parsed.data);
    return NextResponse.json({ ok: true, draft, modelUsed });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la génération du plan.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
