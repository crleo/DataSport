import { NextResponse } from "next/server";
import { loadSavedPlanAsRichDraft } from "@/db/queries/plans";
import { generatePlanPdfBuffer } from "@/lib/export/plan-pdf";
import type { RichPlanDraft } from "@/lib/training/plan-types";

function slugFilename(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "plan-entrainement"
  );
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { planId?: string; draft?: RichPlanDraft };
    const draft = body.planId
      ? await loadSavedPlanAsRichDraft(body.planId)
      : body.draft ?? null;

    if (!draft || !Array.isArray(draft.sessions)) {
      return NextResponse.json(
        { ok: false, message: "Plan introuvable pour l'export PDF." },
        { status: 400 }
      );
    }

    const pdfBuffer = await generatePlanPdfBuffer(draft);
    const filename = `${slugFilename(draft.planName)}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la génération du PDF.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
