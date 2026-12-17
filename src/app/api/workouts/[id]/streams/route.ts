import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { workoutStreams } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  const { id } = await context.params;
  const row = await db
    .select()
    .from(workoutStreams)
    .where(eq(workoutStreams.workoutId, id))
    .get();

  if (!row) {
    return NextResponse.json({ ok: true, streams: null });
  }

  try {
    return NextResponse.json({
      ok: true,
      sampleCount: row.sampleCount,
      streams: JSON.parse(row.streamsJson),
    });
  } catch {
    return NextResponse.json({ ok: false, streams: null }, { status: 500 });
  }
}
