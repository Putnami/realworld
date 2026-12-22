#!/usr/bin/env bash
# What `putnami lint,test,build --impacted` re-runs after a change, from a cache that holds the state before it.
#
#   impacted.sh <repository> <commit before> <commit after>
#
# It works in a fresh clone, whose build cache starts empty: it checks everything at the first commit, then the
# impacted projects at the second one. The answer does not depend on what ran in <repository> before.
set -euo pipefail

repo="$(cd "$1" && pwd)"; before="$(git -C "$repo" rev-parse "$2")"; after="$(git -C "$repo" rev-parse "$3")"
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
git clone -q --shared --no-checkout "$repo" "$dir/clone"
cd "$dir/clone"
git checkout -q --detach "$before"
cd implementations/conduit
putnami install >/dev/null 2>&1
putnami lint,test,build --all --no-fix >"$dir/before.log" 2>&1 || { tail -30 "$dir/before.log"; echo "the state before does not pass"; exit 1; }
git checkout -q --detach "$after"
putnami install >/dev/null 2>&1
start=$(date +%s.%N)
status=0
putnami lint,test,build --impacted --baseline "$before" --no-fix --no-color >"$dir/after.log" 2>&1 || status=$?
end=$(date +%s.%N)
cat "$dir/after.log"
echo
echo "== $before..$after"
echo "exit status: $status"
echo "wall time: $(echo "$end - $start" | bc | xargs printf '%.1f') s"
echo "tasks run:    $(grep -cE '^ +[a-z-]+ (lint|test|build)~[a-z-]+ (done|FAIL)' "$dir/after.log" || true)"
echo "tasks cached: $(grep -cE '^ +[a-z-]+ (lint|test|build)~[a-z-]+ cached' "$dir/after.log" || true)"
echo "projects whose unit tests ran: $(grep -oE '^ +[a-z-]+ test~test (done|FAIL)' "$dir/after.log" | awk '{print $1}' | sort -u | xargs || true)"
exit "$status"
