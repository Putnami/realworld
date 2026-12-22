#!/usr/bin/env bash
# Runs oracles and regression suites against one checkout of the application.
#
#   run.sh <checkout> <suite>...
#
# Suites: T1 T2 T3 T4 (the oracles of the change requests), base (the RealWorld Hurl suite and
# the bookmarks Hurl file), e2e (the RealWorld and bookmarks browser suites, about 3 minutes).
# It builds the production executable of the checkout, and gives it an empty database on the
# PostgreSQL server that PG_URL names (default postgres://postgres:postgres@127.0.0.1:5432).
# Needs: putnami, hurl 8, psql, bun, and a Chromium that Playwright finds. PORT sets the port.
set -uo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
checkout="$(cd "$1" && pwd)"; shift
app="$checkout/implementations/conduit/apps/conduit"
pg="${PG_URL:-postgres://postgres:postgres@127.0.0.1:5432}"
port="${PORT:-3300}"
db="oracle_${port}_$(date +%s)"
log="$(mktemp -d)"
export BASE_URL="http://127.0.0.1:$port"
export DATABASE_URL="$pg/$db"

(cd "$checkout/implementations/conduit" && putnami build --projects conduit --types --compile) >"$log/build.log" 2>&1 ||
  { echo "FAIL build"; tail -30 "$log/build.log"; exit 1; }
psql -q "$pg/postgres" -c "CREATE DATABASE $db" || exit 1
exe="$(ls "$checkout"/implementations/conduit/.putnami/out/apps/conduit/~build/compile/serve.bundled-* | head -1)"
(cd "$app" && NODE_ENV=production PORT="$port" exec "$exe") >"$log/server.log" 2>&1 &
server=$!
trap 'kill $server 2>/dev/null; wait $server 2>/dev/null; psql -q "$pg/postgres" -c "DROP DATABASE IF EXISTS $db WITH (FORCE)"' EXIT
for _ in $(seq 60); do curl -sf -o /dev/null "$BASE_URL/api/tags" && break; sleep 0.5; done

failed=0
report() { if [ "$2" -eq 0 ]; then echo "PASS $1"; else echo "FAIL $1"; failed=1; fi; }
hurl_suite() { hurl --test --jobs 1 --error-format long --variable "host=$BASE_URL" --variable "uid=$(date +%s)$RANDOM" "${@:2}" >"$log/$1.log" 2>&1; local s=$?; grep -E "^(error|Executed req|Succeeded|Failed)|  -->|actual|expected" "$log/$1.log" | head -20; report "$1" $s; }
playwright() { (cd "$app" && NODE_PATH="$app/node_modules" node_modules/.bin/playwright test --trace off "${@:2}") >"$log/$1.log" 2>&1; local s=$?; grep -E "^ +(✘|[0-9]+\))|Error:|Expected|Received| (passed|failed|skipped|flaky)" "$log/$1.log" | head -30; report "$1" $s; }

for suite in "$@"; do
  case "$suite" in
    base)
      hurl_suite realworld-hurl "$checkout"/specs/api/hurl/*.hurl
      hurl_suite bookmarks-hurl "$app/e2e/bookmarks.hurl" ;;
    e2e) playwright browser-suites ;;
    T*)
      hurl_suite "$suite-hurl" "$here/$suite"-*.hurl
      playwright "$suite-browser" --config "$here/playwright.config.ts" "$suite-"
      if [ "$suite" = T4 ]; then bun "$here/leftovers.ts"; report "T4-leftovers" $?; fi ;;
    *) echo "unknown suite: $suite"; failed=1 ;;
  esac
done
echo "logs: $log"
exit $failed
