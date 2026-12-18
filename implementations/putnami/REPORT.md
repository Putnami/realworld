# Report: RealWorld in Putnami TypeScript (0.7.2 canary, second run)

## Versions

| Piece | Version |
|---|---|
| CLI (`putnami upgrade --global --channel canary`, from 0.7.1) | `0.7.2-20261218162135-a9356ad1d` |
| Extensions `@putnami/typescript`, `@putnami/dev` | `0.7.2-20261218162135-a9356ad1d` |
| Template `typescript-web-database` | `0.7.2-20261218162135-a9356ad1d` |
| `@putnami/application`, `@putnami/database`, `@putnami/runtime` | `0.7.2-20261218162135-a9356ad1d` (workspace `catalog`) |
| `@putnami/web` | `0.7.2-20261218163138-f82f54a69` (a later canary build than the other packages) |
| Bun (workspace `packageManager`) | `1.4.5` |
| Hurl | `8.0.0` |
| `@playwright/test` | `1.63.0` |

`putnami init --workspace conduit --project conduit --template typescript-web-database --channel canary`
created the workspace in an empty `implementations/putnami/`; `putnami upgrade --channel canary`, run
right after inside it, found everything up to date and pinned nothing new.

## Results

| Check | Result |
|---|---|
| Hurl API suite (`specs/api/hurl`, unmodified) | 13 / 13 files, 157 / 157 requests, against the production executable; also green on the first full run against the development server |
| Playwright E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`) | 92 passed, 0 failed, 48 skipped, against the production executable, no test retried or flaky. The skips are the suite's own in `ssr` mode: `error-handling.spec.ts` and `user-fetch-errors.spec.ts` whole, and the SPA-only tests of `articles`, `auth` and `comments` |
| `putnami lint --projects conduit` | pass (Biome; 12 warnings left, no error) |
| `putnami test --projects conduit` | 9 / 9 passed on an isolated PostgreSQL, 68.8% line coverage |
| `putnami build --projects conduit` (type-check) | pass |
| `putnami build --projects conduit --types --compile` | pass: `.putnami/out/conduit/~build/compile/serve.bundled-linux-x64`, which served both suites above |
| `putnami lint,test,build --impacted --enforce-coverage` | 13 / 13 tasks succeeded (no baseline on the work branch, so every project selected) |

How to run them, from `implementations/putnami/`, with a PostgreSQL at `localhost:5432`:

```bash
putnami build --projects conduit --types --compile
cd conduit && DATABASE_URL='postgres://postgres@localhost:5432/conduit?sslmode=disable' \
  NODE_ENV=production PORT=3100 ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64 &
cd .. && HOST=http://localhost:3100 ../../specs/api/run-api-tests-hurl.sh
NODE_PATH=$PWD/conduit/node_modules node conduit/node_modules/@playwright/test/cli.js test -c playwright.config.ts
```

`playwright.config.ts` sets `TEST_MODE=ssr` and `API_BASE` itself and starts the executable on
port 3100 when none is running (`BASE_URL` points it at another server instead).

## Timeline (UTC, 2026-12-18, container clock)

| Checkpoint | Time | Since start |
|---|---|---|
| Start | 16:36:48 | 0 |
| First source file written (`src/db/schema.ts`) | 16:40 | +3 min |
| First page served (Conduit pages; `putnami serve` was up with the API at 16:44) | 16:49 | +12 min |
| First Hurl file green | 16:44 | +7 min |
| Hurl fully green | 16:45 | +8 min (second full run; the first failed one request, F4) |
| E2E fully green | 16:59 on the development server, 17:03 on the production executable | +22 min, +26 min |
| End | 17:10 | +33 min |

Two full E2E runs on the development server: the first had 4 failures (F5 and one strict-locator
collision of my own), the second was green.

## Learning before the first source file

| Read or ran | Size |
|---|---|
| `experiments/next-vs-putnami/BRIEF.md`, `README.md` | 7 KB |
| `putnami init --help`, `putnami init` and `putnami upgrade` output | 6 KB |
| Workspace `AGENTS.md`, `conduit/AGENTS.md`, `conduit/README.md`, the template's 12 files | 8 KB |
| `putnami context pack --task web-app --project conduit` (the `build-a-web-app.md` guide) | 15 KB |
| `AI.md` of `@putnami/application` and `@putnami/web` | 22 KB |
| `application/doc/authentication.md` (whole), `static-files.md` (first 80 lines), `endpoint-builder.md` (error handling) | 13 KB |
| `.d.ts` greps for a JWT signer (`src/security/**`) | 2 KB |
| The spec: frontend `templates.md`, `routing.md`, `styles.md`, `api.md`, `tests.md`, `SELECTORS.md`, the E2E specs and helpers (comments stripped), the Hurl error files and the assertions of the others | 140 KB |
| `@putnami/database` `AI.md`, `advanced-queries.md` (the SQL client section) | 14 KB |

Read later: `http-server.md` (`onError`, middleware), `security.md` and `security.types.d.ts`
(F4), `plugins.md` (lifecycle, for the seed), `web/doc/file-based-routing.md`,
`data-loading.md`, `forms-and-actions.md` (cookies on a redirect), `document-management.md`
(`<Style>`), `web/doc/configuration.md` (CSP, F5), and the `putnami-build-for-production`
skill. Nothing from putnami.dev was needed.

## Code

Hand-written, non-blank lines; generated (`schema/http-routes.json`, `.gen/`) excluded, nothing
vendored (the theme is read through the `shared-assets` symlink, F3).

| Area | Lines | Files |
|---|---|---|
| API routes | 210 | `src/api/**`, `src/server/http.ts` |
| Domain service (validation, rules) and auth (JWT, strategies) | 298 | `src/server/conduit.ts`, `src/server/auth.ts` |
| Database (tables, migrations, repositories with SQL, seed) | 384 | `src/db/schema.ts`, `src/server/repositories.ts`, `src/server/seed.ts` |
| Frontend (pages, loaders, actions, components, page helpers, Markdown) | 1,414 | `src/app/**`, `src/ui/**`, `src/lib/types.ts`, `src/server/{web,feed-action,profile-loader,profile-action,editor,markdown}.ts` |
| Tests | 133 | `test/*.ts` |
| Config and composition | 119 | `src/main.ts`, `src/serve.ts`, `putnami.json`, `conf/.env.yaml`, `playwright.config.ts` |
| Total | 2,558 | |

Command, from `implementations/putnami/conduit` (one area shown):

```bash
cat $(find src/api -name '*.ts') src/server/http.ts | grep -cv '^\s*$'
```

## Architecture

One Putnami application (`src/main.ts`) serves everything on one port: `api({ prefix: '/api' })`
mounts the file-based REST routes of `src/api/`, `react()` the server-rendered pages of
`src/app/`, `staticFiles()` the theme and the default avatar that `options.generate.assets`
copies from the repository's `assets/`. `authenticate()` runs before every route with
`hmacJwtStrategy({ scheme: 'Token' })` for the API and a small strategy that reads the same JWT
from the pages' httpOnly cookie (never on `/api`), so `ctx.user` means the same thing in an
endpoint, a loader and an action.

One `ConduitService` holds the validation and the rules and throws a `DomainError` in the
RealWorld shape; three repositories (`Repository` subclasses) hold the SQL, through `this.sql`,
since lists need joins, counts and per-viewer flags. API routes are thin wrappers that a global
`http({ onError })` turns into `{ "errors": ... }`; page loaders and actions call the same service
in-process. Pages post plain forms with `<CsrfInput />` to one `action.ts` per page, dispatching
on an `intent` field, and redirect with 303, so they work before hydration; only the editor's tag
pills need React state. Three inline, versioned migrations create the schema, and a
`startupCompleted()` plugin seeds `johndoe`, a second author and four articles when `johndoe` is
missing.

## What I could not finish

Nothing in the brief is left. One deviation from the idiomatic path: the RealWorld 401 body comes
from a middleware that rewrites `.secure()`'s refusal (F4).

## Compared with earlier runs

The two earlier runs were read only after both suites passed here, with `git show`:
`origin/work/adoring-thompson-4y8k45-putnami` (0.7.1) and
`origin/work/adoring-thompson-4y8k45-putnami-canary` (first canary run, CLI
`0.7.2-20261218123356-e1086d477`, packages from the same build, template from `...102830-d5957e2f4`).

### Frictions

| Friction | 0.7.1 | Canary 1 | This run |
|---|---|---|---|
| `putnami init` runs `git init` inside the enclosing repository | F1 | gone | gone |
| `onError` anchor broken / recipe missing | F2 | gone | gone (the recipe was enough) |
| Theme outside the workspace (`generate.assets`) | F3, undocumented | F6, documented, refused; vendored copies | still refused, but a symlink inside the workspace passes (F3): no vendored copy this time |
| HS256 / `Token` scheme auth | F4, absent | F2, verify only, no signer | still no signer (F2) |
| `.secure()` 401 body cannot be reshaped | – | F4, worked around with a helper | still there (F4), worked around with a middleware |
| Hurl version, `/api` doubled in the brief | F5, F9 | gone (brief) | gone |
| Build fails when `http-routes.json` changes | F6 | gone (warning) | gone (warning) |
| `<Style href>` renders an empty `<style>` | F7 | gone | gone |
| `putnami deps add` has no `--dev` | F8 | gone | gone |
| `--impacted` finds no baseline on a work branch | E1 | F12 | still there (one message, no cost; not logged again) |
| `putnami lint` fixes by default | E2 | F9, rewrote vendored theme | still fixes by default and names the files; nothing vendored to damage (not logged) |
| Shell-completions error in `putnami upgrade` | – | F1 | still there (F1) |
| `useTxConnection()` shown without its arguments | – | F3 | not met: this run used `Repository.sql` |
| `putnami serve` answers on a proxy port, the app on another | – | F5 | same layout; I read the member's port from the serve output, no cost (not logged) |
| An action that returns a web `Response` answers `{}` | – | F7, the costliest (12 min) | not met: the actions return `HttpResponse.redirect(...).pushHeader('Set-Cookie', ...)` as `forms-and-actions.md` shows |
| `conduit.localhost` does not resolve in Node | – | F8 | not met (the E2E ran on `127.0.0.1:<port>`, then on the executable) |
| `putnami test` type-checks a file outside the tsconfig | – | F10 | still there (F7) |
| Executable started outside the project dir answers 500 for static files | – | F11 | not met: the `putnami-build-for-production` skill was read first |
| Default CSP blocks the template's CDN links and external avatars | – | handled (CSP read during the frontend) | new as a logged friction (F5): cost one E2E run |
| `@playwright/test` not resolvable from `specs/e2e/` | – | used `NODE_PATH` (not logged) | logged (F6, environment) |

In short: of the first canary run's 12 frictions, 4 remain (shell completions, no JWT signer, the
`.secure()` 401 body, the types task's file set), 1 changed form (assets outside the workspace,
now passable through a symlink), and 5 were not met because this run took the documented path
from the start (useTxConnection, Response from an action, `.localhost`, executable directory,
serve ports). New entries: the CSP default (cost one E2E run) and the Playwright resolution (an
environment note).

### Side by side

| | 0.7.1 run | Canary run 1 | Canary run 2 (this run) |
|---|---|---|---|
| Hurl (unmodified, 8.0.0) | 157 / 157, 13 / 13 files | 157 / 157, 13 / 13 (first full run) | 157 / 157, 13 / 13 (second full run) |
| E2E, `ssr` | 92 passed, 0 failed, 48 skipped | 92 / 0 / 48 | 92 / 0 / 48, no retry |
| Project tests | 7 / 7, 68% | 4 / 4, 73.5% | 9 / 9, 68.8% |
| Lint, type-check, production build | pass | pass | pass |
| Agent turns | 145 (session records) | about 110 (self-count) | about 95 (self-count; the session records hold the exact number) |
| Wall time | 22.9 min (session records) | about 37 min (container clock) | about 33 min (container clock, 16:37 to 17:10) |
| First source file | +3 min | +3 min | +3 min |
| First page served | +2 min (template page) | +6 min (template), +11 min (Conduit home) | +7 min (API on `serve`), +12 min (Conduit pages) |
| First Hurl file green | +7 min | +7 min | +7 min |
| Hurl fully green | +7 min | +7 min | +8 min |
| E2E fully green | +22 min (production) | +27 min (dev), +33 min (production) | +22 min (dev), +26 min (production) |
| Full E2E runs to green | not recorded | 3 (one hung 10 min behind F7) | 2 |
| Hand-written lines | ~2,330 | ~2,450 | 2,558 (non-blank) |
| Frictions logged | 9 (+2 evolution) | 12 | 7 (5 framework or tooling, 1 convention, 1 environment) |

The API checkpoints are the same in all three runs (+7 to +8 minutes): the docs now cover
authentication and the error recipe, and the remaining API frictions (no signer, the 401 body)
each cost a turn or two. The spread is in the frontend: this run avoided the runtime surprises of
the first canary run by following `forms-and-actions.md` and the production skill literally, and
lost its one extra E2E run to the CSP default instead.
