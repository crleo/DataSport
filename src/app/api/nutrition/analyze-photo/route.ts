import { NextResponse } from "next/server";
import { z } from "zod";
import { analyzeMealPhoto } from "@/lib/ai/gemini-client";

const bodySchema = z.object({
  imageBase64: z.string().min(50, "Image manquante."),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]).default("image/jpeg"),
  contextNote: z.string().max(400).optional(),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message ?? "Photo invalide." },
        { status: 400 }
      );
    }
    const cleanBase64 = parsed.data.imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const { estimate, modelUsed } = await analyzeMealPhoto({
      base64Data: cleanBase64,
      mimeType: parsed.data.mimeType,
      contextNote: parsed.data.contextNote,
    });
    return NextResponse.json({ ok: true, estimate, modelUsed });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur analyse photo IA.";
    return NextResponse.json({ ok: false, message: msg }, { status: 500 });
  }
}
