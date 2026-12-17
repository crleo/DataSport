import { NextResponse } from "next/server";
import { z } from "zod";
import { analyzeMealText } from "@/lib/ai/gemini-client";

const bodySchema = z.object({
  description: z.string().min(3, "Décrivez le repas.").max(1000),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message ?? "Texte invalide." },
        { status: 400 }
      );
    }
    const { estimate, modelUsed } = await analyzeMealText(parsed.data.description);
    return NextResponse.json({ ok: true, estimate, modelUsed });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur analyse texte IA.";
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}
