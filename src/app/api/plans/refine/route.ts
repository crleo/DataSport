import { NextResponse } from "next/server";
import { z } from "zod";
import { refinePlanDraftWithAi } from "@/lib/ai/plan-refiner";
import type { RichPlanDraft } from "@/lib/training/plan-types";

const bodySchema = z.object({
  draft: z.custom<RichPlanDraft>(
    (val) =>
      typeof val === "object" &&
      val !== null &&
      "sessions" in val &&
      "blocks" in val &&
      "metadata" in val
  ),
  constraints: z.string().max(600).optional(),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "Brouillon de plan invalide pour l'affinage IA." },
        { status: 400 }
      );
    }

    const { draft, modelUsed } = await refinePlanDraftWithAi({
      draft: parsed.data.draft,
      constraints: parsed.data.constraints,
    });

    return NextResponse.json({
      ok: true,
      draft,
      modelUsed: `Hybride Local + ${modelUsed}`,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de l'affinage IA du plan.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
