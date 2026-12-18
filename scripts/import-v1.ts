import fs from "node:fs";
import path from "node:path";
import { getSqlite } from "../src/db";
import {
  formatV1SyncSummary,
  syncFromV1JsonSnapshot,
  syncFromV1SqliteFile,
} from "../src/lib/import/v1-sync";

const sourceArg =
  process.argv[2] ??
  "C:/Users/crleo/Python/app_planning/veloxlog/data/training.db";

const srcPath = path.resolve(sourceArg);

async function run() {
  console.log(`[DataSport] Synchronisation PlanSport V1 : ${srcPath}`);
  const isJson = srcPath.toLowerCase().endsWith(".json");
  const summary = isJson
    ? await syncFromV1JsonSnapshot(JSON.parse(fs.readFileSync(srcPath, "utf8")), {
        includeWorkouts: true,
        includeProfile: true,
        overwriteExisting: false,
      })
    : await syncFromV1SqliteFile(srcPath, {
        includeWorkouts: true,
        includeProfile: true,
        overwriteExisting: false,
      });

  console.log(`[DataSport] ${formatV1SyncSummary(summary)}`);
  console.log(summary);
  getSqlite().close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
