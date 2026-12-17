import { NextResponse } from "next/server";
import { getSqlite } from "@/db";

export const dynamic = "force-dynamic";

export async function GET(): Promise<NextResponse> {
  try {
    const sqlite = getSqlite();
    sqlite.prepare("SELECT 1").get();
    return NextResponse.json({ ok: true, status: "healthy", version: "2.0.0" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "DB error";
    return NextResponse.json(
      { ok: false, status: "unhealthy", message },
      { status: 500 }
    );
  }
}
