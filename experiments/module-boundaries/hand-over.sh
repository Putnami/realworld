#!/usr/bin/env bash
# Puts one change request and its oracle in a runner's checkout, where git ignores them.
#
#   hand-over.sh <checkout> <T1|T2|T3|T4>
#
# The runner finds change/<Tn>/request.md, and checks its work with
# change/<Tn>/oracle/run.sh . <Tn>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; checkout="$(cd "$1" && pwd)"; request="$2"
to="$checkout/change/$request/oracle"
rm -rf "$checkout/change"
mkdir -p "$to"
cp "$here/tasks/$request"-*.md "$checkout/change/$request/request.md"
cp "$here/oracles/$request"-* "$here/oracles/"{run.sh,support.ts,playwright.config.ts} "$to/"
[ "$request" != T4 ] || cp "$here/oracles/leftovers.ts" "$to/"
exclude="$(git -C "$checkout" rev-parse --path-format=absolute --git-path info/exclude)"
mkdir -p "$(dirname "$exclude")"
grep -qx '/change/' "$exclude" 2>/dev/null || echo '/change/' >>"$exclude"
