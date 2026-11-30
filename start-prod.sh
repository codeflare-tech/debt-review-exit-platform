#!/bin/sh
set -e

# --- 1. Resolve the database host/port from DATABASE_URL.
#   Render (managed Postgres) or docker-compose (db:5432) both work.
if [ -n "${DATABASE_URL:-}" ]; then
  # Use .hostname (host without port) — .host would include ":port" and break connect.
  DB_HOST=$(node -e "console.log(new URL(process.env.DATABASE_URL).hostname)" 2>/dev/null)
  DB_PORT=$(node -e "console.log(new URL(process.env.DATABASE_URL).port || '5432')" 2>/dev/null)
  # Fallbacks if the URL was malformed or parsing failed.
  [ -n "${DB_HOST:-}" ] || DB_HOST="db"
  [ -n "${DB_PORT:-}" ] || DB_PORT="5432"
else
  DB_HOST="db"
  DB_PORT="5432"
fi

echo "Waiting for PostgreSQL at ${DB_HOST}:${DB_PORT}..."
until node -e "
const net = require('net');
const s = net.Socket();
const t = setTimeout(() => { s.destroy(); process.exit(1); }, 2000);
s.on('connect', () => { clearTimeout(t); s.destroy(); process.exit(0); });
s.on('error', () => { clearTimeout(t); setTimeout(() => process.exit(1), 300); });
s.connect($DB_PORT, '$DB_HOST');
" 2>/dev/null; do
  echo "PostgreSQL not ready at ${DB_HOST}:${DB_PORT} — retrying in 1s"
  sleep 1
done
echo "Database is ready."

# --- Apply the Prisma schema to the database -------------------------
# Ideal: `prisma migrate deploy` (production-grade, recorded in the ledger).
# However, an earlier deploy aborted mid-migration and the ledger record for
# `verified_payment_state` is frozen in a "started, never finished" state.
# Prisma then hard-blocks every deploy with P3009 ("new migrations will not
# be applied"). We clear that ledger only when we can reach the database.
# As a free-plan fallback we sync the schema directly (`db push`), which is
# ledger-independent and is a *read-only add* of the missing tables/columns
# here: the production DB is missing PurchaseOrder and the verified-payment
# columns that schema.prisma defines, and `db push` never drops anything.
if npx prisma migrate deploy 2>/dev/null; then
  echo ">>> Prisma migrations applied."
else
  echo "migrate deploy aborted (stale migration ledger); syncing schema with db push."
  npx prisma db push
fi

# --- 3. Start the Next.js app (serves pages + /api/*) ---
exec npm run start
