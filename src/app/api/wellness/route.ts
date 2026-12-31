import { NextResponse } from "next/server";
import { desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { dailyWellness, injuryLogs } from "@/db/schema";
import { isValidIsoDate, todayIso } from "@/lib/date";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const rawDate = searchParams.get("date");
  const date = isValidIsoDate(rawDate) ? rawDate : todayIso();

  const [wellness, activeInjuries] = await Promise.all([
    db.select().from(dailyWellness).where(eq(dailyWellness.date, date)).get(),
    db
      .select()
      .from(injuryLogs)
      .where(ne(injuryLogs.status, "resolved"))
      .orderBy(desc(injuryLogs.date), desc(injuryLogs.createdAt))
      .all(),
  ]);

  return NextResponse.json({
    ok: true,
    date,
    wellness: wellness ?? null,
    activeInjuries,
  });
}
