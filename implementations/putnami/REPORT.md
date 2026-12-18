# Report: RealWorld in Putnami TypeScript (0.7.2 canary rerun)

## Versions

| Piece | Version |
|---|---|
| CLI (`putnami upgrade --global --channel canary`) | `0.7.2-20261218123356-e1086d477` |
| Extensions `@putnami/typescript`, `@putnami/dev` | `0.7.2-20261218123356-e1086d477` |
| Template `typescript-web-database` | `0.7.2-20261218102830-d5957e2f4` |
| `@putnami/application`, `@putnami/database`, `@putnami/runtime`, `@putnami/web` | `0.7.2-20261218123356-e1086d477` (workspace `catalog`) |
| Bun (workspace `packageManager`) | `1.4.5` |
| Hurl | `8.0.0` |
| `@playwright/test` | `1.63.0` |

`putnami upgrade --channel canary`, run in the workspace right after `putnami
init ... --channel canary`, found everything already on canary and pinned
nothing new.

## Results

| Check | Result |
|---|---|
| Hurl API suite (`specs/api/hurl`, unmodified) | 13 / 13 files, 157 / 157 requests, against the production executable (and on the first run against the development server) |
| Playwright E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`) | 92 passed, 0 failed, 48 skipped by the suite itself in `ssr` mode (`error-handling.spec.ts`, 31, and `user-fetch-errors.spec.ts`, 14, whole; one SPA-only test each in `articles`, `auth` and `comments`), against the production executable; no test retried |
| `putnami lint --projects conduit` | pass (Biome; vendored `public/` excluded, F9) |
| `putnami test --projects conduit` | 4 / 4 passed on an isolated PostgreSQL, 73.5% line coverage |
| `putnami build --projects conduit` (type-check) | pass |
| `putnami build --projects conduit --types --compile` | pass: `.putnami/out/conduit/~build/compile/serve.bundled-linux-x64`, which served both suites above |
| `putnami lint,test,build --impacted --enforce-coverage` | 13 / 13 tasks succeeded (every project selected, F12) |

How to run them, from `implementations/putnami/`, with a PostgreSQL at
`localhost:5432`:

```bash
putnami build --projects conduit --types --compile
cd conduit && DATABASE_URL='postgres://postgres@localhost:5432/conduit?sslmode=disable' \
  NODE_ENV=production PORT=3000 ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64 &
cd .. && HOST=http://localhost:3000 ../../specs/api/run-api-tests-hurl.sh
TEST_MODE=ssr API_BASE=http://localhost:3000/api NODE_PATH=$PWD/conduit/node_modules \
  ./conduit/node_modules/.bin/playwright test --config playwright.config.ts
```

## Timeline (UTC, 2026-12-18, container clock)

| Checkpoint | Time |
|---|---|
| Start | 13:58 |
| First source file written (`src/db/schema.ts`) | 14:01 |
| First page served (`putnami serve`, placeholder home page; the Conduit home page at 14:09) | 14:04 |
| First Hurl file green | 14:05 |
| Hurl fully green | 14:05 (first full run, 13 / 13) |
| E2E fully green | 14:25 on the development server, 14:31 on the production executable |
| End | 14:35 |

About 10 of the 37 minutes went to one E2E run that hung behind F7 (an
action's `Response` answered as `{}`, so every registration timed out) before
its output was read.

## Learning before the first source file

| Read or ran | Size |
|---|---|
| `experiments/next-vs-putnami/BRIEF.md`, `README.md` | 7 KB |
| `putnami --help`, `putnami init --help` | 5 KB |
| `putnami init` and `putnami upgrade` output, workspace `AGENTS.md`, `conduit/AGENTS.md` and `README.md`, the template's 12 source files | 12 KB |
| `putnami context pack --task web-app --project conduit` (the `build-a-web-app.md` guide) | 15 KB |
| `AI.md` of `@putnami/application`, `@putnami/web`, `@putnami/database` | 36 KB |
| `application/doc/authentication.md` (whole), `static-files.md` (whole) | 19 KB |
| Excerpts: `endpoint-builder.md` (responses, error handling), `security.md` (CSRF exemption, `.secure()`), `advanced-queries.md` (SQL client, transactions), `data-loading.md` (cookies, redirects) | 20 KB |
| `.d.ts` greps: `useTxConnection`, `Principal`, `AuthStrategy`, `HttpException`, `ErrorHandler`, JWT exports | 4 KB |
| The spec: `SELECTORS.md`, the frontend pages (`templates.md`, `routing.md`, `styles.md`, `api.md`, `tests.md`), the E2E specs and helpers (mostly whole), the Hurl error files whole and the others' assertions | 150 KB |

Read later: `web/doc/file-based-routing.md` and `client-side-features.md`
(layout loaders), `document-management.md` (`<Style>`), `web/doc/configuration.md`
(CSP), `HttpResponse` `.d.ts`, the `putnami-build-for-production` skill (after
F11). Nothing from putnami.dev was needed: the packages' own `doc/` folders
answered every question.

## Code

Hand-written lines (blank lines included); generated files
(`schema/http-routes.json`, `.gen/`) and vendored files (`public/styles.css`,
`public/default-avatar.svg`) excluded.

| Area | Lines | Files |
|---|---|---|
| API routes | 178 | `src/api/**` |
| Domain services, SQL, auth, JWT, errors, Markdown, seed | 731 | `src/server/{users,articles,errors,jwt,auth,db,http,seed,markdown}.ts` |
| Frontend (pages, loaders, actions, components, page helpers) | 1,305 | `src/app/**`, `src/lib/**`, `src/server/{web,home,profile,editor}.ts` |
| Database (migrations) | 68 | `src/db/schema.ts` |
| Application composition | 42 | `src/main.ts`, `src/serve.ts` |
| Tests | 78 | `test/app.test.ts` |
| Config | 45 | `playwright.config.ts`, `conduit/putnami.json`, `conf/.env.yaml` |
| Total | ~2,450 | |

Command, from `implementations/putnami/conduit` (one area shown):

```bash
cat $(find src/api -name '*.ts') | wc -l
```

## Architecture

One Putnami application (`src/main.ts`) serves everything on one port:
`api({ prefix: '/api' })` mounts the file-based REST routes of `src/api/`,
`react()` the server-rendered pages of `src/app/`, and `staticFiles()` the
theme and the default avatar from `public/`. `authenticate()` runs before every
route with three strategies: `hmacJwtStrategy` for `Authorization: Token` and
`Bearer`, and a small strategy that reads the same JWT from the pages'
httpOnly cookie; so `ctx.user` is set the same way for the API and the pages.

Domain services (`src/server/users.ts`, `articles.ts`) hold the validation
rules and raw SQL through `useTxConnection()` (lists need joins, aggregates
and per-viewer flags), and throw an `ApiError` in the RealWorld shape that a
global `http({ onError })` answers. The API routes are thin wrappers around the
services, and the page loaders and actions call the same services directly,
without an HTTP hop. Pages use plain HTML forms with `<CsrfInput />` that post
to each route's `action.ts` and redirect (303), so every interaction works
before hydration and Playwright sees real navigations; the editor's tag input
is the one place that needs the hydrated page, and its action also adds a
tag when Enter posts the form before hydration. Two versioned migrations
create the schema; a startup plugin seeds `johndoe` and a second author.

## What I could not finish

Nothing in the brief is left. Two deliberate deviations: the RealWorld 401
body comes from a `userId(ctx)` helper instead of `.secure()` (F4), and the
theme files are vendored copies, since the build may not read outside the
workspace (F6).
