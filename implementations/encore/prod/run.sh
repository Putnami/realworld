#!/usr/bin/env bash
# Builds the release bundle and runs it as a production process on PORT
# (default 8080), without Docker: the bundle runs on Bun with Encore's native
# runtime, configured by prod/infra.config.json (Postgres at localhost:5432,
# database conduit_prod). Migrations are applied with psql, as a deployer would.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-8080}"
PGHOST="${PGHOST:-localhost}" PGUSER="${PGUSER:-postgres}"
export PGHOST PGUSER PGPASSWORD="${CONDUIT_DB_PASSWORD:-postgres}"

encore build dist --metadata-out dist/metadata --ui plain

psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'conduit_prod'" | grep -q 1 \
  || psql -d postgres -qc "CREATE DATABASE conduit_prod"
psql -d conduit_prod -qc "CREATE TABLE IF NOT EXISTS schema_migrations (version BIGINT PRIMARY KEY)"
for f in $(ls dist/metadata/migrations/conduit/*.up.sql | sort -V); do
  v="$(basename "$f" | cut -d_ -f1)"
  if [ -z "$(psql -d conduit_prod -tAc "SELECT 1 FROM schema_migrations WHERE version = $v")" ]; then
    echo "applying $(basename "$f")"
    psql -d conduit_prod -q -v ON_ERROR_STOP=1 --single-transaction \
      -c "\\i $f" -c "INSERT INTO schema_migrations (version) VALUES ($v)"
  fi
done

export ENCORE_RUNTIME_LIB="$(encore component path runtime/ts)/encore-runtime.node"
export ENCORE_INFRA_CONFIG_PATH="$PWD/prod/infra.config.json"
export ENCORE_LISTEN_ADDR="127.0.0.1:$PORT"
export CONDUIT_DB_PASSWORD="$PGPASSWORD"
export CONDUIT_JWT_SECRET="${CONDUIT_JWT_SECRET:-change-me-$(hostname)}"
export ENCORE_SERVICE_AUTH_KEY="${ENCORE_SERVICE_AUTH_KEY:-change-me}"
cd dist/release/conduit
exec bun encore.main.mjs
