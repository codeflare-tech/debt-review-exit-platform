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

# --- 2. Apply Prisma migrations (seeds the schema once) ---
npm run prisma:migrate

# --- 3. Start the Next.js app (serves pages + /api/*) ---
exec npm run start
