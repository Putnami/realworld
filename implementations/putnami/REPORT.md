# Report: RealWorld in Putnami TypeScript (0.7.2 canary, third run)

## Versions

| Piece | Version |
|---|---|
| CLI (`putnami upgrade --global --channel canary`, from 0.7.1) | `0.7.2-20261219120029-c50acfb7f` |
| Extensions `@putnami/typescript`, `@putnami/dev` | `0.7.2-20261219120029-c50acfb7f` |
| Template `typescript-web-database` | `0.7.2-20261219120029-c50acfb7f` |
| `@putnami/application`, `@putnami/database`, `@putnami/runtime`, `@putnami/web` | `0.7.2-20261219120029-c50acfb7f` (workspace `catalog`) |
| Bun (workspace `packageManager`) | `1.4.5` |
| Hurl | `8.0.0` |
| `@playwright/test` | `1.63.0` (matches the preinstalled browser) |
| `marked` | `^18.4.2` |

`putnami init conduit --template typescript-web-database --channel canary` created the
workspace in an empty `implementations/putnami/`. `putnami upgrade --channel canary`, run right
after inside it, found every extension, the template and the dependencies already on canary
(`0 updated`). Every piece comes from one canary build this time.

## Results

| Check | Result |
|---|---|
| Hurl API suite (`specs/api/hurl`, unmodified) | 13 / 13 files, 157 / 157 requests: green on the first full run against the development server (18:33), and against the production executable |
| Playwright E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`) | 92 passed, 0 failed, 48 skipped, no retry (`--retries=0`), against the production executable and against the development server. The 48 skips are the suite's own in `ssr` mode: `error-handling.spec.ts` (31) and `user-fetch-errors.spec.ts` (14) whole, and one SPA-only test each in `articles`, `auth` and `comments` |
| `putnami lint --projects conduit` | pass (Biome; 8 warnings, no error) |
| `putnami test --projects conduit` | 8 / 8 passed on an isolated PostgreSQL, 75.3% line coverage |
| `putnami build --projects conduit` (type-check) | pass |
| `putnami build --projects conduit --types --compile` | pass: `.putnami/out/conduit/~build/compile/serve.bundled-linux-x64`, which served both suites above |
| `putnami lint,test,build --impacted --enforce-coverage` | 13 / 13 tasks succeeded (no baseline on the work branch, so every project selected) |

How to run them, from `implementations/putnami/`, with a PostgreSQL at `localhost:5432`:

```bash
putnami build --projects conduit --types --compile
cd conduit && NODE_ENV=production PORT=3000 JWT_SECRET=<secret> \
  DATABASE_URL='postgres://postgres@localhost:5432/conduit?sslmode=disable' \
  ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64 &
cd .. && HOST=http://localhost:3000 ../../specs/api/run-api-tests-hurl.sh
NODE_PATH=$PWD/conduit/node_modules TEST_MODE=ssr API_BASE=http://localhost:3000/api \
  node conduit/node_modules/@playwright/test/cli.js test
```

`playwright.config.ts` (workspace root) extends `specs/e2e/playwright.base.ts`, points `testDir`
at `specs/e2e`, and starts `putnami serve conduit --port 3000` when nothing answers on the port
(`E2E_PORT` picks another one).

## Timeline (UTC, 2026-12-19, container clock)

| Checkpoint | Time | Since start |
|---|---|---|
| Start | 18:26:20 | 0 |
| First source file written (`src/lib/errors.ts`) | 18:29:26 | +3 min |
| First page served (`putnami serve`, the API and a placeholder home page) | 18:32 | +6 min |
| First Hurl file green | 18:33 | +7 min |
| Hurl fully green | 18:33 | +7 min (first full run, 13 / 13) |
| First Conduit page served | 18:36:56 | +11 min |
| E2E fully green | 18:42:46 on the development server, 18:52:32 on the production executable | +16 min, +26 min |
| End | 18:55 | +29 min |

Full E2E runs: two on the development server (86 / 6 failures, then 92 / 0), two on the
production executable (91 / 1, F8, then 92 / 0).

## Learning before the first source file

| Read or ran | Size |
|---|---|
| `experiments/next-vs-putnami/BRIEF.md`, `README.md` | 7 KB |
| `putnami --help`, `putnami init --help` | 5 KB |
| `putnami init` and `putnami upgrade` output, workspace `AGENTS.md`, `conduit/AGENTS.md`, the template's 16 files | 12 KB |
| `putnami context pack --task web-app --project conduit` (the `build-a-web-app.md` guide) | 15 KB |
| `AI.md` of `@putnami/application`, `@putnami/web`, `@putnami/database` | 37 KB |
| `application/doc/authentication.md` (whole), greps of `security.md` | 14 KB |
| Excerpts: `static-files.md` (80 lines), `document-management.md` (`<Style>`), `endpoint-builder.md` (cookies, the 422 recipe), `http-server.md` (`onError`), `advanced-queries.md` (the SQL client), `repository.md` (custom repositories) | 25 KB |
| `.d.ts` greps for a JWT verifier (`src/security/**`, `src/oauth/**`) | 3 KB |
| The spec: `SELECTORS.md`, the frontend pages (`templates.md`, `routing.md`, `styles.md`, `api.md`, `tests.md`), the E2E specs and helpers (comments stripped, `error-handling` and `user-fetch-errors` skipped), the Hurl files (errors whole, the others' assertions) | 140 KB |

Read later: `migrations.md` (F2), the `putnami-add-page` skill, `data-loading.md` (redirects),
`web/doc/configuration.md` (CSP, F3), `testing.md` (`submitForm`), the
`putnami-build-for-production` skill (after F6), `forms-and-actions.md` (the action result, F8).
Nothing from putnami.dev was needed: the packages' own `doc/` folders answered every question.

## Code organization

One project, `conduit/`, organized by domain as the template's `AGENTS.md` asks: business code
lives in the domain folders, and `src/app/` and `src/api/` hold only routes.

```
conduit/
  src/
    main.ts                 composition: plugins, migrations, providers, onError, CSP
    serve.ts                entry point (template)
    users/                  users.table.ts (table, follows, repository, migration)
                            users.service.ts (accounts, sign-in, profiles, follows)
                            profile.query.ts (data of a profile page)
    articles/               articles.table.ts (articles, tags, favorites, repository, migration)
                            articles.service.ts (validation, slugs, feeds, favorites, tags)
                            home.query.ts (data of the feeds), editor.form.ts (editor form handling)
    comments/               comments.table.ts, comments.service.ts
    auth/                   jwt.ts (sign, verify, cookie strategy), current.ts, session.ts
    lib/                    errors.ts (RealWorld error type), markdown.ts (safe Markdown)
    seed/                   demo.seed.ts (johndoe and three articles, a versioned migration)
    api/                    19 REST routes under /api, one file per method, thin wrappers
    app/                    the pages: loader.ts, action.ts, page.tsx per route (29 files)
    ui/                     React components the pages share (feeds, profile, editor, forms)
  test/                     app.test.ts (API and pages on a migrated database), markdown.test.ts
  public/                   styles.css, default-avatar.svg (vendored, F1), app.css
playwright.config.ts        the E2E suite, at the workspace root (F5)
```

The API routes and the page loaders and actions call the same three services in-process; there
is no HTTP hop between the pages and the API.

## Code size

Hand-written, non-blank lines; generated (`schema/http-routes.json`, `.gen/`, `infra/`) and
vendored files (`public/styles.css`, `public/default-avatar.svg`) excluded.

| Area | Lines | Files |
|---|---|---|
| API | 168 | `src/api/**` (19 routes) |
| Pages | 1,069 | `src/app/**` (633), `src/ui/**` (422), `public/app.css` (14) |
| Domain | 485 | `src/*/*.service.ts`, `src/*/*.query.ts`, `src/articles/editor.form.ts`, `src/lib/*.ts` |
| Database | 360 | `src/*/*.table.ts` (tables, repositories with SQL, migrations: 320), `src/seed/demo.seed.ts` (40) |
| Auth | 69 | `src/auth/*.ts` |
| Configuration | 108 | `src/main.ts`, `src/serve.ts`, `putnami.json`, `conf/.env.yaml`, `playwright.config.ts` |
| Tests | 93 | `test/*.ts` |
| Total | 2,352 | |

Command: `bash ../count-lines.sh` from `implementations/putnami/conduit` (the script is committed
beside this report; each area is `cat <files> | grep -cv '^\s*$'`).

## Architecture

One Putnami application serves everything on one port. `api({ prefix: '/api' })` mounts the
file-based REST routes of `src/api/`, `react()` the server-rendered pages of `src/app/`, and
`staticFiles()` the theme from `public/`. `authenticate()`, prepended to `http()`, runs before
every route with `hmacJwtStrategy` for `Authorization: Token` and `Bearer`, and a small strategy
that reads the same JWT from the pages' httpOnly cookie, so `ctx.user` means the same in an
endpoint, a loader and an action. Protected endpoints use `.secure()`, and one global
`http({ onError })` turns its refusal and the domain's `AppError` into the RealWorld
`{"errors": {...}}` body.

Each domain has a `Repository` subclass with raw SQL (`this.sql`, `this.conn('read')`), since
lists need joins, counts and per-viewer flags, and a service with the validation rules. Pages
post `<Form>`s with `<CsrfInput />` to one `action.ts` per route, dispatching on an `intent`
field, and redirect with 303; the favorite buttons of the lists post plain forms to the article's
action with a `back` path. Everything works without JavaScript, including the editor's tag
input (F8). Markdown is rendered on the server with `marked`, raw HTML escaped. Four inline,
versioned migrations create the schema and seed the demo data.

## What I could not finish

Nothing in the brief is left. Deviations: the theme files are vendored copies (F1), and the
session cookie is verified by hand-written HMAC code (F7).

## Compared with earlier runs

Read after both suites passed here, with `git show`:
`origin/work/adoring-thompson-4y8k45-putnami-canary` (canary 1, CLI `0.7.2-20261218123356-e1086d477`)
and `origin/work/adoring-thompson-4y8k45-putnami-canary-2` (canary 2, CLI
`0.7.2-20261218162135-a9356ad1d`). This run: `0.7.2-20261219120029-c50acfb7f`.

### Frictions

| Friction | Canary 1 | Canary 2 | This run |
|---|---|---|---|
| Shell-completions error in `putnami upgrade` | F1 | F1 | gone (`Shell completions refreshed`) |
| No signer for HS256 tokens | F2 | F2 | gone: `signHmacJwt` exists and the docs show it |
| HS256 verification only from the `Authorization` header (a cookie needs hand-written code) | (worked around, not logged) | (worked around, not logged) | logged (F7) |
| `useTxConnection()` shown without its arguments | F3 | not met | not met (this run used `Repository.sql`) |
| `.secure()` 401 body cannot be reshaped | F4 | F4 | gone: `onError` receives the `UnauthorizedException`, as `authentication.md` documents |
| `putnami serve` answers on a proxy port | F5 | same layout, no cost | gone: `--port 3000` gives the app the port, the index moves to 3001 |
| Theme outside the workspace (`generate.assets`) | F6, refused | F3, refused, symlink passes | F1, refused with a clear message; vendored copies |
| An action returning a web `Response` answers `{}` | F7 | not met | not met (`HttpResponse.redirect().pushHeader()` as documented) |
| `<project>.localhost` does not resolve in Node | F8 | not met | not met |
| `putnami lint` fixes by default | F9 | not logged | still fixes by default and names the files (rewrote 11 formatting-only files); not logged |
| `putnami test` type-checks a file outside the tsconfig | F10 | F7 | still there (F5), clearer message that names the importing file |
| Executable started outside the project folder: static files fail | F11 (500) | not met | still there (F6), now a silent 404 |
| `--impacted` finds no baseline on a work branch | F12 | not logged | still there (one message, no cost); not logged |
| Default CSP blocks the RealWorld head links | handled | F5 | still there (F3) |
| `@playwright/test` not resolvable from `specs/e2e/` | not logged | F6 | still there (F4) |
| Migrations of several namespaces run in namespace order | – | not met (one schema file) | new (F2): met because this run followed the template's one-folder-per-domain layout |
| Editor tag input before hydration | – | handled (action adds a typed tag) | new as a logged friction (F8): cost one production E2E run |

Of canary 2's seven frictions, three are gone (shell completions, the missing signer, the 401
body) and four remain (assets outside the workspace, the CSP default, Playwright resolution, the
types task's file set). Two runtime frictions of canary 1 that canary 2 avoided are confirmed
gone or avoided again (the serve port now works with `--port`). New entries come from choices of
this run: following the template's domain layout exposed the cross-namespace migration order
(F2), and the cookie session exposed the header-only verifier (F7).

### Side by side

| | Canary run 1 | Canary run 2 | Canary run 3 (this run) |
|---|---|---|---|
| Hurl (unmodified, 8.0.0) | 157 / 157, 13 / 13 (first full run) | 157 / 157 (second full run) | 157 / 157 (first full run) |
| E2E, `ssr` | 92 / 0 / 48 | 92 / 0 / 48, no retry | 92 / 0 / 48, no retry |
| Project tests | 4 / 4, 73.5% | 9 / 9, 68.8% | 8 / 8, 75.3% |
| Lint, type-check, production build | pass | pass | pass |
| Agent turns (self-count; the session records hold the exact number) | about 110 | about 95 | about 105 |
| Wall time (container clock) | about 37 min | about 33 min | about 29 min (18:26 to 18:55) |
| First source file | +3 min | +3 min | +3 min |
| First page served | +6 min (template), +11 min (Conduit home) | +7 min (API), +12 min (Conduit pages) | +6 min (API and placeholder), +11 min (Conduit pages) |
| First Hurl file green | +7 min | +7 min | +7 min |
| Hurl fully green | +7 min | +8 min | +7 min |
| E2E fully green | +27 min (dev), +33 min (production) | +22 min (dev), +26 min (production) | +16 min (dev), +26 min (production) |
| Full E2E runs to green | 3 | 2 | 2 on dev, 2 on production |
| Hand-written lines (non-blank) | ~2,450 (blank lines included) | 2,558 | 2,352 |
| Frictions logged | 12 | 7 | 8 (cost: about 21 minutes in all, F8 the largest at 6) |

The API checkpoint stays at +7 minutes in all three runs; this time the API needed no workaround
at all (`.secure()` with `onError`, `signHmacJwt`), and its only cost was the migration order
(F2). The development E2E went green 6 minutes earlier than in canary 2. The production run then
lost about 10 minutes, to a hydration race in the editor that only a cold executable showed (F8)
and to F6, so the production checkpoint is the same as canary 2's.
