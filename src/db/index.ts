import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

export type AppDatabase = BetterSQLite3Database<typeof schema>;

declare global {
  var __plansportSqlite: Database.Database | undefined;
  var __plansportDb: AppDatabase | undefined;
}

export function getDatabasePath(): string {
  return path.resolve(
    /*turbopackIgnore: true*/ process.env.DATABASE_PATH ?? "./data/plansport.db"
  );
}

function createSqliteConnection(): Database.Database {
  const dbPath = getDatabasePath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  return sqlite;
}

export function getSqlite(): Database.Database {
  if (!globalThis.__plansportSqlite) {
    globalThis.__plansportSqlite = createSqliteConnection();
  }
  return globalThis.__plansportSqlite;
}

export function getDb(): AppDatabase {
  if (!globalThis.__plansportDb) {
    globalThis.__plansportDb = drizzle(getSqlite(), { schema });
  }
  return globalThis.__plansportDb;
}

export const db = new Proxy({} as AppDatabase, {
  get(_target, prop, receiver) {
    return Reflect.get(getDb(), prop, receiver);
  },
});
