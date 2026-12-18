import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { db, getSqlite } from "@/db";
import {
  athleteProfile,
  coachConversations,
  coachMessages,
  dailyMetActivities,
  dailyNutrition,
  dailyWellness,
  nutritionEntries,
  nutritionFavorites,
  planBlocks,
  planWorkouts,
  racePlans,
  thresholdHistory,
  trainingPlans,
  weeklyTargets,
  workouts,
  workoutStreams,
  workoutTemplates,
} from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") ?? "json";
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === "sqlite") {
    const tmpPath = path.join(os.tmpdir(), `datasport-backup-${Date.now()}.db`);
    try {
      const sqlite = getSqlite();
      await sqlite.backup(tmpPath);
      const buffer = fs.readFileSync(tmpPath);
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": "application/x-sqlite3",
          "Content-Disposition": `attachment; filename="datasport-${stamp}.db"`,
        },
      });
    } finally {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    }
  }

  // JSON export strips OAuth tokens and any Gemini API key override
  const includeStreams = searchParams.get("streams") === "1";
  const profiles = (await db.select().from(athleteProfile).all()).map((p) => ({
    ...p,
    geminiApiKeyOverride: null,
    openaiApiKeyOverride: null,
  }));

  const payload = {
    version: "2.1.0",
    exportedAt: new Date().toISOString(),
    data: {
      athleteProfile: profiles,
      thresholdHistory: await db.select().from(thresholdHistory).all(),
      workouts: await db.select().from(workouts).all(),
      workoutStreams: includeStreams
        ? await db.select().from(workoutStreams).all()
        : [],
      workoutTemplates: await db.select().from(workoutTemplates).all(),
      dailyWellness: await db.select().from(dailyWellness).all(),
      dailyNutrition: await db.select().from(dailyNutrition).all(),
      nutritionEntries: await db.select().from(nutritionEntries).all(),
      dailyMetActivities: await db.select().from(dailyMetActivities).all(),
      nutritionFavorites: await db.select().from(nutritionFavorites).all(),
      coachConversations: await db.select().from(coachConversations).all(),
      coachMessages: await db.select().from(coachMessages).all(),
      trainingPlans: await db.select().from(trainingPlans).all(),
      planBlocks: await db.select().from(planBlocks).all(),
      planWorkouts: await db.select().from(planWorkouts).all(),
      weeklyTargets: await db.select().from(weeklyTargets).all(),
      racePlans: await db.select().from(racePlans).all(),
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="datasport-${stamp}.json"`,
    },
  });
}
