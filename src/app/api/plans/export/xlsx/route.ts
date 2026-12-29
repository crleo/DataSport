import { NextResponse } from "next/server";
import { loadSavedPlanAsRichDraft } from "@/db/queries/plans";
import { generatePlanXlsxBuffer } from "@/lib/export/plan-xlsx";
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
        { ok: false, message: "Plan introuvable pour l'export Excel." },
        { status: 400 }
      );
    }

    const xlsxBuffer = await generatePlanXlsxBuffer(draft);
    const filename = `${slugFilename(draft.planName)}.xlsx`;

    return new NextResponse(new Uint8Array(xlsxBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la génération Excel.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
