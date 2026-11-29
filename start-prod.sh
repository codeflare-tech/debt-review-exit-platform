#!/bin/sh
set -e

# --- 1. Wait until PostgreSQL accepts connections ---
until nc -z db 5432 2>/dev/null; do
  echo "Waiting for PostgreSQL (db:5432)..."
  sleep 1
done
echo "Database is ready."

# --- 2. Apply Prisma migrations (seeds the schema once) ---
npm run prisma:migrate deploy

# --- 3. Start the Next.js app (serves pages + /api/*) ---
exec npm run start
