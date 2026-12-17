# Report: RealWorld with Next.js

Next.js 16.5.3 (App Router, Turbopack), React 19.3, Prisma 7.10.1 on PostgreSQL 16,
npm 10, Node 22. One application serves the API under `/api` and the server-rendered
frontend.

## Results

| Check | Result |
|---|---|
| Hurl suite, Hurl 8.0.0, unmodified, `HOST=http://localhost:3000` | **13 / 13 files, 157 / 157 requests** pass |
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
| First Hurl file green | 22:11 (all 13 files at once) |
| Hurl fully green | 22:11. That run used Hurl 7.1.0, which the brief then prescribed, on a copy without the `count()` line it cannot parse; the first unmodified run, with Hurl 8.0.0 once the brief was corrected, passed at 22:30 on the same code |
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

- `window.__conduit_debug__` is exposed, but `getToken()` returns `null` and the user's
  `token` is empty: the JWT lives in an httpOnly cookie, as the brief allows. No `ssr` test
  reads it.

## Evolution

Task: article bookmarks (`experiments/next-vs-putnami/evolution/EVOLUTION.md`). Base branch
merged first (`git merge FETCH_HEAD`, no conflict).

### Timeline (UTC, 2026-12-17)

| Checkpoint | Time |
|---|---|
| Start of the task (EVOLUTION.md read) | 22:30 |
| First file edited (`prisma/schema.prisma`) | 22:30 |
| Hurl bookmarks green (first run) | 22:31 |
| Bookmarks E2E green (first run) | 22:31 |
| All suites green again (Hurl, E2E, lint, type-check, unit tests, build) | 22:34 |

### Files edited or created

Lines added / removed, from `git diff --numstat`.

| Area | File | + / − |
|---|---|---|
| Database | `prisma/schema.prisma` (model `Bookmark`, relations) | +16 / −0 |
| Database | `prisma/migrations/20261217223027_bookmarks/migration.sql` (generated by `prisma migrate dev`) | +21 / −0 |
| Domain | `lib/articles.ts` (`addBookmark`, `removeBookmark`, `isBookmarked`, `listBookmarks`) | +39 / −0 |
| API | `app/api/articles/[slug]/bookmark/route.ts` (new) | +22 / −0 |
| API | `app/api/user/bookmarks/route.ts` (new) | +14 / −0 |
| Frontend | `app/actions.ts` (`bookmarkAction`) | +8 / −0 |
| Frontend | `components/Buttons.tsx` (`BookmarkButton`) | +18 / −1 |
| Frontend | `app/article/[slug]/page.tsx` (button, bookmarked state) | +8 / −3 |
| Frontend | `app/bookmarks/page.tsx` (new) | +38 / −0 |
| Frontend | `components/ArticleList.tsx` (configurable empty-state class) | +7 / −1 |
| Frontend | `components/NavBar.tsx` (Bookmarks link) | +3 / −0 |
| Frontend | `proxy.ts` (`/bookmarks` needs a session) | +2 / −1 |
| Tests | `playwright.evolution.config.ts` (new) | +13 / −0 |
| Config | `package.json` (`test:e2e:evolution` script) | +2 / −1 |

Hand-written: 13 files, about 190 lines added; plus one generated migration.

### What was re-run to verify, and how long it took

Next.js has no impact analysis: everything was re-run.

| Command | Duration |
|---|---|
| `npx prisma migrate dev --name bookmarks` + `npx prisma generate` | ~3 s |
| `npm run typecheck`, `npm run lint` (during the change) | ~4 s |
| `npm run build` | 6 s |
| `hurl --test … evolution/bookmarks.hurl` | < 1 s, 22 / 22 requests |
| `npm run test:e2e:evolution` | 4 s, 2 / 2 passed |
| `HOST=http://localhost:3000 specs/api/run-api-tests-hurl.sh` (Hurl 8.0.0) | 2 s, 13 / 13 files, 157 / 157 requests |
| `npm run lint` / `npm run typecheck` / `npm test` | 2 s / 2 s / 1 s, all pass |
| `TEST_MODE=ssr API_BASE=http://localhost:3000/api npm run test:e2e` | 139 s, 92 passed, 0 failed, 48 skipped |

### Tests that broke on the way

None. The empty state of `/bookmarks` must be an `.article-preview` (the oracle reads
`.article-preview` text `No bookmarks yet.`), while the feeds' empty states must not be
(E2E counts previews), so `ArticleList` got an `emptyClassName` option instead of changing
the shared empty state.
