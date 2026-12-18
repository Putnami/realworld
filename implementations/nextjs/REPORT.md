# Report: RealWorld with Next.js (second run)

Next.js 16.5.3 (App Router, Turbopack), React 19.3, Prisma 7.10.1 on PostgreSQL 16,
npm 10, Node 22. One application serves the REST API under `/api` (route handlers) and the
server-rendered frontend.

## Results

| Check | Result |
|---|---|
| Hurl suite, Hurl 8.0.0, unmodified, `HOST=http://localhost:3000` | **13 / 13 files, 157 / 157 requests** pass (dev server and production build) |
| Playwright E2E, `TEST_MODE=ssr`, unmodified, production build | **92 passed, 0 failed, 48 skipped**, 0 flaky, on two consecutive full runs |
| ESLint (`npm run lint`, `eslint-config-next`) | pass, 0 warnings |
| Type-check (`npm run typecheck`: `next typegen && tsc --noEmit`) | pass |
| Unit tests (`npm test`, Vitest) | 1 file, 5 tests pass |
| Production build (`npm run build`, `npm start`) | pass; both suites ran against it |

The 48 skipped E2E tests are skipped by the suite itself in `ssr` mode: all of
`error-handling.spec.ts` and `user-fetch-errors.spec.ts`, which mock browser API traffic,
plus 3 SPA-only tests (delete article/comment answered with 200, invalid token in
`localStorage`).

## Timeline (UTC, 2026-12-18)

| Checkpoint | Time |
|---|---|
| Start | 16:36 |
| First source file written (`lib/db.ts`, after `prisma/schema.prisma` at 16:40) | 16:42 |
| First response served (`/api/tags`, dev server) | 16:43 |
| First Hurl file green | 16:44 (all 13 files on the first run) |
| Hurl fully green | 16:44 |
| First page served (`/`, home with feed and tags) | 16:47 |
| First full E2E run (85 passed, 6 failed, 1 flaky) | 16:53 |
| E2E fully green | 17:03 |
| End (report written, pull request opened) | 17:08 |

## Learning: what was read before the first source file

| Source | Rough size |
|---|---|
| `experiments/next-vs-putnami/BRIEF.md`, `README.md` | 7 KB |
| Frontend spec docs (`templates.md`, `routing.md`, `styles.md`, `api.md`, `tests.md`) | 25 KB |
| `specs/e2e/SELECTORS.md`, `playwright.base.ts`, `helpers/*.ts` | 25 KB |
| `specs/api/openapi.yml` | 25 KB |
| All Hurl files (assertion lines on types filtered out for the happy-path files) | ~40 KB |
| E2E spec files except `error-handling` and `user-fetch-errors` (only their skip lines) | ~85 KB |
| `create-next-app --help`, generated `AGENTS.md`, `package.json`, `next.config.ts`, `.gitignore` | 5 KB |
| Next.js docs from `node_modules/next/dist/docs`: `index.md`, `guides/authentication-with-cache-components.md`, first 120 lines of `getting-started/caching.md`, "Opting out" of `guides/instant-navigation.md`, most of `messages/blocking-prerender-dynamic.md`, `route-segment-config/instant.md`, "With Cache Components" of `getting-started/route-handlers.md`, `params` lines of `file-conventions/route.md`, excerpts of `guides/forms.md`, `getting-started/mutating-data.md`, `functions/cookies.md` | ~50 KB |
| `npm view prisma dist-tags`, `prisma init --help`, generated `prisma7.config.ts`, `schema.prisma`, `.env` | 4 KB |

Read later, while building: `functions/unstable_rethrow.md`, the "HTTP contract" section of
`guides/streaming.md`, `file-conventions/proxy.md`, `guides/preserving-ui-state.md`,
"Navigation with Activity" of `config/next-config-js/cacheComponents.md`, the install line
of `guides/testing/vitest.md`; about 30 KB.

## Code

Hand-written non-blank lines; generated code (`generated/prisma`, `next-env.d.ts`, the
lockfile) and copied assets excluded. Counted with `cat <files> | grep -cv '^\s*$'` per area:

| Area | Files | Lines |
|---|---|---|
| API: route handlers and their HTTP helper | `app/api/**/route.ts`, `lib/api.ts` | 224 |
| Domain layer shared by API and pages | `lib/services/*.ts`, `lib/{validation,errors,auth}.ts` | 515 |
| Frontend: layout, pages, components, Server Actions, session, formatting, markdown, proxy | `app/**/*.tsx`, `app/actions.ts`, `components/*.tsx`, `lib/{session,format,markdown}.ts`, `proxy.ts` | 1161 |
| Database: Prisma schema, seed, client | `prisma/schema.prisma`, `prisma/seed.ts`, `lib/db.ts` | 171 (+92 generated migration SQL) |
| Tests: unit tests | `tests/*.ts` | 50 |
| Config | `next.config.ts`, `prisma.config.ts`, `playwright.config.ts`, `vitest.config.mts`, `scripts/copy-assets.mjs`, `eslint.config.mjs` | 75 |

## Architecture

- **One domain layer, two adapters.** `lib/services/*` hold validation, authorization and
  persistence; they return API-shaped DTOs or throw `AppError` (status + RealWorld error
  body). Route handlers under `app/api` map HTTP to them through a small `handle()` wrapper;
  pages and Server Actions call the same functions directly, so the frontend never calls its
  own API over HTTP.
- **Auth.** HS256 JWT (`jose`), bcrypt password hashes. The API reads
  `Authorization: Token …` (or `Bearer`); the frontend keeps the same JWT in an httpOnly
  cookie set by the login and register Server Actions. `proxy.ts` redirects before rendering
  (signed-out visitors of `/editor`, `/settings`, `/?feed=following`; signed-in visitors of
  `/login`, `/register`); pages and actions re-check the session.
- **Rendering.** Every page renders per request on the server. Mutations are
  `<form action={serverAction}>` (favorite, follow, delete article, delete comment, logout),
  so they work before hydration and call `refresh()` or `redirect()`. Client Components are
  limited to forms that show errors (`useActionState`), the editor's tag list, the active
  navbar link and the debug bridge.
- **Data.** Prisma with the `pg` driver adapter. Tags are a table plus an `ArticleTag` join
  with a `position` column (keeps tag order); `/api/tags` lists tags in use, most recently
  used first. Favorites and follows are join tables; cascades handle deletes. Slugs are the
  title slug plus a random suffix, stable across edits.
- **Departures from the scaffold:** `cacheComponents` is turned off ([F7](FRICTIONS.md));
  the navbar Settings link is a plain `<a>` ([F9](FRICTIONS.md)).

## Not finished

- `window.__conduit_debug__` is exposed, but `getToken()` returns `null` and the user's
  `token` is empty: the JWT lives in an httpOnly cookie, as the brief allows. No `ssr` test
  reads it.
- Unknown articles and profiles answer a real `404` only because Cache Components is off;
  with it on, they would answer `200` with the not-found UI ([F6](FRICTIONS.md)).

## Compared with the earlier run

The earlier Next.js run is on branch `work/adoring-thompson-4y8k45-next`
(`implementations/nextjs/REPORT.md` and `FRICTIONS.md` there). This run did not read it
until both suites were green.

### Effort and timeline

| Measure | Earlier run (2026-12-17) | This run (2026-12-18) |
|---|---|---|
| Turns (agent tool calls, build phase) | not recorded in its report | ~100 (estimate from this session) |
| Wall time, start → end | 26 min (22:04 → 22:30) | 32 min (16:36 → 17:08) |
| Start → first source file | 4 min | 6 min |
| Start → first page served | 11 min | 11 min |
| Start → Hurl fully green | 7 min (on Hurl 7.1.0 with a patched copy; 26 min for the first unmodified 8.0.0 run) | 8 min (unmodified, Hurl 8.0.0 from the start) |
| Start → E2E fully green | 23 min | 27 min |
| E2E runs needed until green | not recorded | 3 full runs plus targeted reruns |

### Results

| Check | Earlier run | This run |
|---|---|---|
| Hurl | 13 / 13 files, 157 / 157 requests | 13 / 13 files, 157 / 157 requests |
| E2E (`ssr`) | 92 passed, 0 failed, 48 skipped, 0 flaky | 92 passed, 0 failed, 48 skipped, 0 flaky |
| Unit tests | 2 files, 9 tests (Vitest) | 1 file, 5 tests (Vitest) |
| Lint, type-check, build | pass | pass |

### Code size (hand-written lines)

| Area | Earlier run | This run |
|---|---|---|
| API + domain layer | 664 | 739 (224 handlers + 515 domain) |
| Frontend | 1073 | 1161 |
| Database | 168 | 171 |
| Tests + test configs | 103 | 50 tests (configs counted under Config) |
| Config | 25 | 75 |

The two counts used slightly different rules (the earlier one also dropped comment lines and
counted test configs under Tests), so differences under ~10% are noise.

### Frictions side by side

| Friction | Earlier run | This run |
|---|---|---|
| Cache Components + Partial Prefetching on by default, much reading before coding | F1 (convention, ~6 min) | not logged as a friction; same reading, counted in Learning |
| `prisma` `latest` dist-tag is an RC | F2 (tooling, ~1 min) | F1 (tooling, ~2 min) |
| `prisma init` writes `prisma7.config.ts`, ignores `--url` | F3 (tooling, ~2 min) | F2 (tooling, ~2 min) |
| `HOST` with `/api` in brief / CLAUDE.md | F4 (spec, ~1 min) | not met (brief already corrected) |
| Hurl 7.1.0 cannot parse `count()` | F5 (spec, ~4 min) | not met (brief now prescribes 8.0.0) |
| Session read behind `<Suspense>` leaves fallback in the DOM | F6 (doc, ~8 min) | not met: used `instant = false` on every segment instead of Suspense |
| `@types/node@^20` blocks Vitest | F7 (tooling, ~1 min) | F8 (tooling, ~3 min) |
| Hidden `<Activity>` routes break E2E selectors; only fix is turning Cache Components off | F8 (missing-feature, ~12 min) | F7 (convention, ~8 min) |
| Shared suite cannot resolve `@playwright/test`; build type-checks `playwright.config.ts` | F9 (tooling, ~2 min) | F4 (tooling, ~2 min); the type-check half fixed with a `paths` entry, not logged |
| ESLint `no-page-custom-font` speaks of `pages/_document.js` in an App Router layout | not met | F3 (error-message, ~2 min) |
| Generic `try/catch` in route handlers swallows the prerender bail-out | not logged (its report lists `unstable_rethrow.md` as read) | F5 (doc, ~4 min) |
| `redirect()`/`notFound()` give 307/404 in dev, 200 in production with Cache Components | not logged | F6 (convention, ~6 min) |
| Logout server action cancelled by the next `page.goto` (URL commits late with `<Link>`) | not logged | F9 (convention, ~7 min) |
| **Total build-phase frictions** | 9 (≈ 37 min) | 9 (≈ 36 min) |

Both runs converged on the same architecture (domain layer shared by route handlers and
Server Actions, JWT in an httpOnly cookie, `proxy.ts` for auth redirects, Prisma with the
`pg` adapter) and the same decisive departure from the scaffold: turning Cache Components
off because of hidden `<Activity>` routes. Four frictions repeat with similar cost (Prisma
dist-tag, `prisma init`, `@types/node` vs Vitest, out-of-tree `@playwright/test`). The rest
differ by path taken rather than by luck: the earlier run paid for the `<Suspense>` pattern
and the old Hurl version, this run paid for keeping Cache Components on longer (prerender
bail-out, 200 statuses) and for a logout race that the earlier run did not report.
