import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { verifyImportApiKey } from "@/lib/auth/password";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";
import { importActivityFileBuffer } from "@/lib/import/pipeline";

export const dynamic = "force-dynamic";

async function isAuthorized(request: NextRequest): Promise<boolean> {
  const { searchParams } = new URL(request.url);
  const apiKey =
    request.headers.get("x-api-key") ??
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    searchParams.get("api_key");

  if (verifyImportApiKey(apiKey)) return true;

  const cookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(cookie);
}

/**
 * Unified import endpoint for Web dropzone & iOS Shortcuts (Coros .fit export).
 * Supports:
 * - multipart/form-data (field `file` OR any single File field from Apple Shortcuts)
 * - raw binary body (Apple Shortcuts "Request Body: File") with optional ?filename= or X-Filename
 * ALWAYS returns `{ ok, status, message, workoutId?, error? }` so iOS Shortcuts reading `message`
 * display clear feedback on both success and error.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!(await isAuthorized(request))) {
    const msg = "Clé API ou session invalide (vérifiez X-API-Key).";
    return NextResponse.json(
      { ok: false, status: "unauthorized", message: msg, error: msg },
      { status: 401 }
    );
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    const { searchParams } = new URL(request.url);
    const headerTitle =
      searchParams.get("title") ??
      request.headers.get("x-workout-title") ??
      undefined;
    let filename =
      searchParams.get("filename") ??
      request.headers.get("x-filename") ??
      "activity.fit";
    let bytes: Uint8Array;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      let file: File | null = null;
      const direct = formData.get("file");
      if (direct instanceof File) {
        file = direct;
      } else {
        for (const val of formData.values()) {
          if (val instanceof File) {
            file = val;
            break;
          }
        }
      }
      if (!file) {
        const msg = "Aucun fichier .fit/.gpx/.tcx trouvé dans le formulaire.";
        return NextResponse.json(
          { ok: false, status: "error", message: msg, error: msg },
          { status: 400 }
        );
      }
      const formTitle = formData.get("title");
      filename =
        typeof formTitle === "string" && formTitle.trim()
          ? `${formTitle.trim()}.fit`
          : file.name || filename;
      bytes = new Uint8Array(await file.arrayBuffer());
    } else {
      const disp = request.headers.get("content-disposition") ?? "";
      const dispMatch = disp.match(/filename\*?=(?:UTF-8'')?"?([^";\r\n]+)"?/i);
      if (dispMatch?.[1]) {
        try {
          filename = decodeURIComponent(dispMatch[1]);
        } catch {
          filename = dispMatch[1];
        }
      }
      if (headerTitle?.trim()) {
        filename = `${headerTitle.trim()}.fit`;
      }
      bytes = new Uint8Array(await request.arrayBuffer());
    }

    if (bytes.byteLength === 0) {
      const msg = "Fichier vide reçu.";
      return NextResponse.json(
        { ok: false, status: "error", message: msg, error: msg },
        { status: 400 }
      );
    }

    const outcome = await importActivityFileBuffer(bytes, filename);
    if (outcome.ok) {
      revalidatePath("/");
      revalidatePath("/calendar");
      revalidatePath("/profile");
      revalidatePath("/analytics");
      revalidatePath("/nutrition");
    }
    return NextResponse.json(outcome, { status: outcome.ok ? 200 : 422 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur serveur import.";
    return NextResponse.json(
      { ok: false, status: "error", message: msg, error: msg },
      { status: 500 }
    );
  }
}
