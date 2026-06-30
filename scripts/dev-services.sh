#!/usr/bin/env bash
# Starts a userspace PostgreSQL + Redis for local development WITHOUT root or
# Docker. Postgres comes from the embedded-postgres npm binary; Redis is the
# distro binary extracted under scratch. Safe to re-run (idempotent).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="$ROOT/.devdata"
PGDATA="$DATA/pg"
PGLOG="$DATA/pg.log"
REDISLOG="$DATA/redis.log"
PGPORT="${PGPORT:-5432}"
REDISPORT="${REDISPORT:-6379}"

PGBIN="$ROOT/node_modules/@embedded-postgres/linux-x64/native/bin"

# Redis binary + its private libs (resolved relative to the scratch extract dir).
REDIS_DIR="${REDIS_DIR:-$DATA/redis}"
REDIS_BIN="$REDIS_DIR/usr/bin/redis-server"
REDIS_LIBS="$REDIS_DIR/usr/lib/x86_64-linux-gnu"

mkdir -p "$DATA"

# ---- PostgreSQL ----
if [ ! -f "$PGDATA/PG_VERSION" ]; then
  echo "Initializing Postgres cluster at $PGDATA…"
  "$PGBIN/initdb" -D "$PGDATA" -U postgres --auth=trust --encoding=UTF8 >/dev/null
fi

if "$PGBIN/pg_ctl" -D "$PGDATA" status >/dev/null 2>&1; then
  echo "Postgres already running."
else
  echo "Starting Postgres on port $PGPORT…"
  "$PGBIN/pg_ctl" -D "$PGDATA" -l "$PGLOG" \
    -o "-p $PGPORT -k /tmp -c listen_addresses=127.0.0.1" -w start
fi

# Create the app database if missing (the embedded binary set has no psql,
# so we use the `pg` client that ships with embedded-postgres).
echo "Ensuring database road_signs exists…"
PGPORT="$PGPORT" node -e '
const { Client } = require("pg");
(async () => {
  const c = new Client({ host: "127.0.0.1", port: Number(process.env.PGPORT), user: "postgres", database: "postgres" });
  await c.connect();
  const r = await c.query("SELECT 1 FROM pg_database WHERE datname=$1", ["road_signs"]);
  if (r.rowCount === 0) await c.query("CREATE DATABASE road_signs");
  await c.end();
})().catch(e => { console.error(e.message); process.exit(1); });
'

# ---- Redis ----
if pgrep -f "redis-server .*:$REDISPORT" >/dev/null 2>&1; then
  echo "Redis already running."
else
  echo "Starting Redis on port $REDISPORT…"
  LD_LIBRARY_PATH="$REDIS_LIBS" nohup "$REDIS_BIN" \
    --port "$REDISPORT" --save "" --appendonly no \
    >"$REDISLOG" 2>&1 &
  sleep 1
fi

echo "Services up: Postgres :$PGPORT, Redis :$REDISPORT"
