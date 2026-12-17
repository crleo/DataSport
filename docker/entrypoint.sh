#!/bin/sh
set -e

echo "[DataSport] Applying Drizzle SQLite migrations..."
node /app/scripts/migrate.mjs

echo "[DataSport] Starting Next.js standalone server..."
exec node /app/server.js
