import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  formatV1SyncSummary,
  syncFromV1JsonSnapshot,
  syncFromV1SqliteBuffer,
  type V1SyncOptions,
} from "@/lib/import/v1-sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseBool(val: FormDataEntryValue | unknown, fallback: boolean): boolean {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "boolean") return val;
  return val === "true" || val === "1" || val === "on";
}

function extractCookieHeader(res: Response): string | null {
  const headers = res.headers as Headers & { getSetCookie?: () => string[] };
  const rawList =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : res.headers.get("set-cookie")
        ? [res.headers.get("set-cookie")!]
        : [];
  const pairs = rawList
    .map((c) => c.split(";")[0]?.trim())
    .filter((c): c is string => Boolean(c));
  return pairs.length > 0 ? pairs.join("; ") : null;
}

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/nutrition");
  revalidatePath("/analytics");
  revalidatePath("/settings");
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    // Mode 1: Direct file upload (.json or .db)
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json(
          { ok: false, message: "Sélectionnez un fichier .json ou .db exporté de PlanSport V1." },
          { status: 400 }
        );
      }

      const options: V1SyncOptions = {
        includeWorkouts: parseBool(form.get("includeWorkouts"), true),
        includeProfile: parseBool(form.get("includeProfile"), true),
        overwriteExisting: parseBool(form.get("overwriteExisting"), false),
      };

      const name = file.name.toLowerCase();
      const buffer = Buffer.from(await file.arrayBuffer());

      const isSqlite =
        name.endsWith(".db") ||
        name.endsWith(".sqlite") ||
        name.endsWith(".sqlite3") ||
        (buffer.length >= 16 &&
          buffer.subarray(0, 15).toString("ascii") === "SQLite format 3");

      const summary = isSqlite
        ? await syncFromV1SqliteBuffer(buffer, options)
        : await syncFromV1JsonSnapshot(JSON.parse(buffer.toString("utf8")), options);

      revalidateAll();
      return NextResponse.json({
        ok: true,
        summary,
        message: formatV1SyncSummary(summary),
      });
    }

    // Mode 2: Direct URL sync from running PlanSport V1 instance
    const body = (await request.json()) as {
      url?: string;
      email?: string;
      password?: string;
      includeWorkouts?: boolean;
      includeProfile?: boolean;
      overwriteExisting?: boolean;
    };

    const rawUrl = (body.url ?? "").trim().replace(/\/+$/, "");
    const email = (body.email ?? "").trim();
    const password = body.password ?? "";

    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      return NextResponse.json(
        { ok: false, message: "URL invalide (ex. http://192.168.1.50:3000)." },
        { status: 400 }
      );
    }
    if (!email || !password) {
      return NextResponse.json(
        { ok: false, message: "Email et mot de passe de l'ancienne app requis." },
        { status: 400 }
      );
    }

    const options: V1SyncOptions = {
      includeWorkouts: parseBool(body.includeWorkouts, true),
      includeProfile: parseBool(body.includeProfile, true),
      overwriteExisting: parseBool(body.overwriteExisting, false),
    };

    // 1. Authenticate against PlanSport V1
    const loginRes = await fetch(`${rawUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(12_000),
    });

    if (!loginRes.ok) {
      let errMsg = "Connexion à l'ancienne app refusée (vérifiez URL / identifiants).";
      try {
        const d = (await loginRes.json()) as { error?: string };
        if (d.error) errMsg = d.error;
      } catch {
        // ignore
      }
      return NextResponse.json({ ok: false, message: errMsg }, { status: 400 });
    }

    const cookieHeader = extractCookieHeader(loginRes);
    if (!cookieHeader) {
      return NextResponse.json(
        { ok: false, message: "Session V1 introuvable après connexion." },
        { status: 502 }
      );
    }

    // 2. Try SQLite backup first (includes streams), fallback to JSON
    const sqliteRes = await fetch(`${rawUrl}/api/backup?format=sqlite`, {
      headers: { Cookie: cookieHeader },
      signal: AbortSignal.timeout(30_000),
    });

    let summary;
    if (sqliteRes.ok) {
      const buf = Buffer.from(await sqliteRes.arrayBuffer());
      summary = await syncFromV1SqliteBuffer(buf, options);
    } else {
      const jsonRes = await fetch(`${rawUrl}/api/backup?format=json`, {
        headers: { Cookie: cookieHeader },
        signal: AbortSignal.timeout(30_000),
      });
      if (!jsonRes.ok) {
        return NextResponse.json(
          { ok: false, message: `Impossible de lire la sauvegarde V1 (HTTP ${jsonRes.status}).` },
          { status: 502 }
        );
      }
      const snapshot = await jsonRes.json();
      summary = await syncFromV1JsonSnapshot(snapshot, options);
    }

    revalidateAll();
    return NextResponse.json({
      ok: true,
      summary,
      message: formatV1SyncSummary(summary),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erreur lors de la synchronisation V1.";
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
