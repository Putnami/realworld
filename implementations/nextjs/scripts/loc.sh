#!/usr/bin/env bash
# Non-blank, non-comment-only lines of hand-written code by area (generated/vendored code excluded).
cd "${1:-$(dirname "$0")/..}"
count() { cat "$@" | grep -v '^\s*$' | grep -vE '^\s*(//|/\*|\*|\*/)' | wc -l; }
echo "API (route handlers + domain): $(count $(find app/api -name '*.ts') lib/api.ts lib/users.ts lib/articles.ts lib/validation.ts lib/errors.ts lib/auth.ts lib/password.ts)"
echo "Frontend (pages, components, actions, session): $(count app/layout.tsx app/actions.ts $(find app -name page.tsx) $(find components -name '*.tsx') lib/session.ts lib/session-cookie.ts lib/format.ts proxy.ts)"
echo "Database (schema, seed, client): $(count prisma/schema.prisma prisma/seed.ts lib/db.ts)"
echo "Tests (unit tests, test configs): $(count tests/*.ts playwright.config.ts vitest.config.mts)"
echo "Config (next, prisma, scripts): $(count next.config.ts prisma.config.ts scripts/sync-assets.mjs)"
