# Report: RealWorld with Next.js

Next.js 16.5.3 (App Router, Turbopack), React 19.3, Prisma 7.10.1 on PostgreSQL 16,
npm 10, Node 22. One application serves the API under `/api` and the server-rendered
frontend.

## Results

| Check | Result |
|---|---|
| Hurl suite, Hurl 7.1.0 as prescribed, unmodified | **0 / 13 files**, 30 requests run, all 13 files stop at the first `jsonpath "$[?count($.*) == 1]" exists`, which Hurl 7.1.0 rejects as an invalid JSONPath ([F5](FRICTIONS.md)). Not an implementation failure, but the oracle is red. |
| Same suite with only that assertion filtered out (copy outside `specs/`) | **13 / 13 files, 157 / 157 requests** pass |
| Playwright E2E, `TEST_MODE=ssr`, unmodified, production build | **92 passed, 0 failed, 48 skipped**, 0 flaky (no retry used) |
| ESLint (`npm run lint`, `eslint-config-next`) | pass, 0 warnings |
| Type-check (`npm run typecheck`: `next typegen && tsc --noEmit`) | pass |
| Unit tests (`npm test`, Vitest) | 2 files, 9 tests pass |
| Production build (`npm run build`, `npm start`) | pass; both suites ran against it |

The 48 skipped E2E tests are skipped by the suite itself in `ssr` mode: all of
`error-handling.spec.ts` (31) and `user-fetch-errors.spec.ts` (14), which mock browser API
traffic, plus 3 SPA-only tests (delete article/comment answered with 200, invalid token in
`localStorage`).

## Timeline (UTC, 2026-12-17)

| Checkpoint | Time |
|---|---|
| Start | 22:04 |
| First source file written (`prisma/schema.prisma`, `lib/db.ts`) | 22:08 |
| First response served (`/api/tags`) | 22:10 |
| First page served (`/`, home with feed and tags) | 22:15 |
| First Hurl file green | never with Hurl 7.1.0 ([F5](FRICTIONS.md)); 22:11 for all 13 files on the filtered copy |
| Hurl fully green | never with Hurl 7.1.0; 22:11 on the filtered copy |
| E2E fully green | 22:27 |
| End (report written, pull request opened) | 22:30 |

## Learning: what was read before the first source file

| Source | Rough size |
|---|---|
| `experiments/next-vs-putnami/BRIEF.md`, `README.md` | 6 KB |
| Frontend spec docs (`templates.md`, `routing.md`, `styles.md`, `api.md`, `tests.md`) | 25 KB |
| `specs/e2e/SELECTORS.md`, `playwright.base.ts`, `helpers/*.ts` | 25 KB |
| `specs/api/openapi.yml` | 25 KB |
| All Hurl files | 49 KB |
| All E2E spec files (skimmed `error-handling` and `user-fetch-errors` for their skip conditions only) | ~85 KB read of 135 KB |
| `create-next-app --help`, generated `AGENTS.md`, `package.json`, `next.config.ts` | 4 KB |
| Next.js docs (from `node_modules/next/dist/docs`): `cacheComponents.md`, `partialPrefetching.md`, `guides/authentication-with-cache-components.md`, first half of `getting-started/caching.md`, "Opting out" of `guides/instant-navigation.md`, "With Cache Components" of `getting-started/route-handlers.md`, headings of `getting-started/mutating-data.md` | ~45 KB |
| `prisma init --help`, the generated `prisma7.config.ts`, `schema.prisma`, `.env` | 3 KB |

Read later, while building: `file-conventions/route.md` (`RouteContext`), `unstable_rethrow.md`,
`connection.md`, `file-conventions/proxy.md`, `messages/blocking-prerender-dynamic.md`,
`guides/preserving-ui-state.md`, `functions/use-router.md` (`bfcacheId`),
`guides/testing/vitest.md`; about 40 KB in total.

## Code

Hand-written lines (non-blank, non-comment), generated code (`app/generated/prisma`,
migrations SQL, `next-env.d.ts`, lockfile) and copied assets excluded. Command:
`bash scripts/loc.sh`.

| Area | Lines |
|---|---|
| API: route handlers and the shared domain layer (`app/api`, `lib/{api,users,articles,validation,errors,auth,password}.ts`) | 664 |
| Frontend: layout, pages, components, Server Actions, session, proxy | 1073 |
| Database: Prisma schema, seed, client | 168 |
| Tests: unit tests, Playwright and Vitest configs | 103 |
| Config: `next.config.ts`, `prisma.config.ts`, asset sync script | 25 |

## Architecture

- **One domain layer, two adapters.** `lib/users.ts` and `lib/articles.ts` hold validation,
  authorization and persistence, and return API-shaped objects or throw `ApiError`
  (status + RealWorld error body). Route handlers under `app/api` translate HTTP to it;
  pages and Server Actions call it directly, so the frontend never calls its own API over HTTP.
- **Auth.** HS256 JWT (`jose`), password hashes with Node's `scrypt`. The API reads
  `Authorization: Token …`; the frontend stores the same JWT in an httpOnly cookie set by the
  login and register actions. `proxy.ts` redirects signed-out visitors of protected pages
  before rendering.
- **Rendering.** Every page is rendered per request on the server (it depends on the session
  cookie). Mutations are `<form action={serverAction}>`, so they also work before hydration;
  only the editor's tag input and form error states are client components. After each
  mutation, `revalidatePath("/", "layout")` refreshes the client router.
- **Data.** Prisma with the `pg` driver adapter. Tags are a `text[]` column on articles
  (keeps their order, makes `?tag=` a `has` filter, `/api/tags` one `unnest` query ordered by
  use). Favorites and follows are join tables; cascades handle deletes.
- **Departure from the scaffold:** `cacheComponents` (on by default) is turned off, because
  hidden `<Activity>` routes broke the E2E selector contract ([F8](FRICTIONS.md)).

## Not finished

- The Hurl suite is not green with the prescribed Hurl 7.1.0, because of the spec's
  `count()` JSONPath assertion ([F5](FRICTIONS.md)). Running it with a newer Hurl was not
  allowed in this run, so whether the unfiltered suite passes on Hurl 8.x is unverified.
- `window.__conduit_debug__` is exposed, but `getToken()` returns `null` and the user's
  `token` is empty: the JWT lives in an httpOnly cookie, as the brief allows. No `ssr` test
  reads it.
