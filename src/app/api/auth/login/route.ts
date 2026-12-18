import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAppPassword } from "@/lib/auth/password";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from "@/lib/auth/session";

const loginSchema = z.object({
  password: z.string().min(1, "Mot de passe requis"),
});

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: "Mot de passe requis." },
        { status: 400 }
      );
    }

    if (!verifyAppPassword(parsed.data.password)) {
      return NextResponse.json(
        { ok: false, message: "Mot de passe incorrect." },
        { status: 401 }
      );
    }

    const forwardedProto = request.headers.get("x-forwarded-proto");
    const isHttpsRequest =
      forwardedProto === "https" || request.url.startsWith("https://");

    const token = await createSessionToken();
    const response = NextResponse.json({ ok: true, message: "Connecté." });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttpsRequest || process.env.COOKIE_SECURE === "true",
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
    return response;
  } catch {
    return NextResponse.json(
      { ok: false, message: "Requête invalide." },
      { status: 400 }
    );
  }
}
