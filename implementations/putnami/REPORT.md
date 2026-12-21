# Report: RealWorld in Putnami TypeScript (0.8.0 canary, fourth run)

## Versions

| Piece | Version |
|---|---|
| CLI (`putnami upgrade --global --channel canary`, from 0.7.1) | `0.8.0-20261221082107-f34c32b57` |
| Extension `@putnami/typescript` | `0.8.0-20261221123246-15900aa5a` |
| Extension `@putnami/dev` | `0.8.0-20261221082107-f34c32b57` |
| Template `typescript-web-database` | `0.8.0-20261220111912-08adec212` |
| `@putnami/application`, `@putnami/database`, `@putnami/runtime`, `@putnami/web` | `0.8.0-20261221123246-15900aa5a` (workspace `catalog`, from `npm.putnami.dev`) |
| Bun (workspace `packageManager`) | `1.4.5` |
| Hurl | `8.0.0` |
| `@playwright/test` | `1.63.0` (matches the preinstalled browser) |
| `marked` | `^18.4.2` |

The framework packages are at the required minimum, `0.8.0-20261221123246-15900aa5a`.
`putnami init conduit --template typescript-web-database --channel canary` created the
workspace in an empty `implementations/putnami/`; `putnami upgrade --channel canary`, run right
after inside it, found everything already on canary (`0 updated`).

## Results

| Check | Result |
|---|---|
| Hurl API suite (`specs/api/hurl`, unmodified) | 13 / 13 files, 157 / 157 requests: green on the first run against the development server, and against the production executable |
| Playwright E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`) | 92 passed, 0 failed, 48 skipped: on the development server with `--retries 0`, and on the production executable (default config, no retry used). The 48 skips are the suite's own in `ssr` mode: `error-handling.spec.ts` (31) and `user-fetch-errors.spec.ts` (14) whole, and one SPA-only test each in `articles`, `auth` and `comments` |
| `putnami lint --projects conduit` | pass (Biome; 11 warnings: `img` without size, `await` in loops; no error) |
| `putnami test --projects conduit` | 10 / 10 passed on an isolated PostgreSQL, 68.9% line coverage |
| `putnami build --projects conduit` (type-check) | pass |
| `putnami build --projects conduit --types --compile` | pass: `.putnami/out/conduit/~build/compile/serve.bundled-linux-x64`, which served both suites above |
| `putnami lint,test,build --impacted --enforce-coverage` | 13 / 13 tasks succeeded (no baseline on the work branch, so every project selected, F5) |

How to run them, from `implementations/putnami/`, with a PostgreSQL at `localhost:5432`:

```bash
putnami build --projects conduit --types --compile
cd conduit && NODE_ENV=production PORT=3000 JWT_SECRET=<secret> \
  DATABASE_URL='postgres://postgres@localhost:5432/conduit?sslmode=disable' \
  ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64 &
HOST=http://127.0.0.1:3000 ../../../specs/api/run-api-tests-hurl.sh
NO_PROXY=127.0.0.1,localhost NODE_PATH=$PWD/node_modules TEST_MODE=ssr \
  API_BASE=http://127.0.0.1:3000/api node_modules/.bin/playwright test
```

`conduit/playwright.config.ts` extends `specs/e2e/playwright.base.ts`, points `testDir` at
`specs/e2e`, writes its reports outside the project (F2), and starts
`putnami serve conduit --port 3000 --no-watch` when nothing answers on the port.

## Timeline (UTC, 2026-12-21, container clock)

| Checkpoint | Time | Since start |
|---|---|---|
| Start | 12:47:01 | 0 |
| First source file written (`src/users/users.table.ts`) | 12:50 | +3 min |
| First page served (`putnami serve`: the API and a placeholder home page) | 12:52:50 | +6 min |
| First Hurl file green | 12:53:15 | +6 min |
| Hurl fully green | 12:53:15 | +6 min (first full run, 13 / 13) |
| First Conduit page served | 12:57:30 | +10 min |
| E2E fully green | 13:07:05 on the development server, 13:10:55 on the production executable | +20 min, +24 min |
| End | 13:14 | +27 min |

Full E2E runs: two on the development server (65 / 27, all but six of the failures caused by
the watching server restarting on the test reports, F2; then 92 / 0), one on the production
executable (92 / 0). The API needed no change after it was first written.

## Learning before the first source file

| Read or ran | Size |
|---|---|
| `experiments/next-vs-putnami/BRIEF.md`, `README.md`, the head of `RESULTS.md` | 9 KB |
| `putnami --help`, `putnami init --help` | 5 KB |
| `putnami init` and `putnami upgrade` output, workspace `AGENTS.md`, `conduit/AGENTS.md`, `README.md`, the template's 19 files | 14 KB |
| `putnami context pack --task web-app --project conduit` (the `build-a-web-app.md` guide) | 15 KB |
| `AI.md` of `@putnami/application`, `@putnami/database`, `@putnami/web` | 37 KB |
| `application/doc/authentication.md` (whole) | 11 KB |
| Excerpts: `forms-and-actions.md` (first 400 lines, then greps), `endpoint-builder.md` (the 422 recipe), `http-server.md` (`onError`), `plugins.md` (the plugin interface), `advanced-queries.md` (typed joins), `document-management.md` (`<Style>`), `static-files.md`, `web/doc/configuration.md` (CSP) | 30 KB |
| The `putnami-add-table` skill | 2 KB |
| The spec: `SELECTORS.md`, `playwright.base.ts`, the E2E helpers, the frontend pages (`templates.md`, `routing.md`, `styles.md`, `tests.md`), the Hurl files (errors whole, the others' assertions) | 75 KB |

Read after the first source file, before the pages: the E2E specs (comments stripped,
`error-handling` and `user-fetch-errors` skipped as `ssr` skips them), about 70 KB. Later: the
`putnami-test-with-database` and `putnami-build-for-production` skills. Nothing from
putnami.dev was needed: the packages' own `doc/` folders and the skills answered every question.

## Code organization

One project, `conduit/`, organized by domain as the template's `AGENTS.md` asks: business code
lives in the domain folders; `src/api/` and `src/app/` hold only routes, and `src/ui/` the React
components the pages share.

```
conduit/
  src/
    main.ts                  composition: plugins, migrations, providers, onError, CSP
    serve.ts                 entry point (template)
    users/                   users.table.ts (users and follows: table, migration)
                             users.service.ts (accounts, passwords, sign-in, profiles, follows)
    articles/                articles.table.ts (articles, tags, favorites: migration)
                             articles.service.ts (lists and feed in SQL, slugs, favorites, tags)
                             markdown.ts (safe Markdown), editor-input.ts (editor form fields)
                             profile-page.ts (data and follow buttons of the profile pages)
    comments/                comments.table.ts, comments.service.ts
    auth/                    jwt.ts (sign, the Token/Bearer/cookie strategy, session cookie)
                             session.ts (page redirects with the cookie), viewer.ts
    lib/                     errors.ts (RealWorld error type), input.ts (validation),
                             page-errors.ts (404 of a page)
    seed/                    seed.ts (johndoe, janedoe, three articles; a start-up plugin)
    api/                     19 REST routes under /api, one file per method, thin wrappers
    app/                     the pages: loader.ts, action.ts, page.tsx per route (30 files)
    ui/                      shared components: previews and pagination, home, profile,
                             editor, error list, avatar
  test/app.test.ts           API, pages and helpers on an isolated, migrated database
  public/                    styles.css, default-avatar.svg (vendored from assets/)
  playwright.config.ts       the E2E suite
```

The API routes and the page loaders and actions call the same three services in-process; there
is no HTTP hop between the pages and the API.

## Code size

Hand-written, non-blank lines; generated (`schema/http-routes.json`, `.gen/`, `infra/`) and
vendored files (`public/styles.css`, `public/default-avatar.svg`) excluded. Formatted by
`putnami lint` (Biome), which breaks long JSX over several lines.

| Area | Lines | Files |
|---|---|---|
| API | 248 | `src/api/**` (19 routes) |
| Pages | 1,267 | `src/app/**` (884), `src/ui/**` (383) |
| Domain | 541 | `src/*/*.service.ts`, `src/articles/{markdown,editor-input,profile-page}.ts`, `src/lib/*.ts` |
| Database | 175 | `src/*/*.table.ts` (migrations: 116), `src/seed/seed.ts` (59) |
| Auth | 44 | `src/auth/*.ts` |
| Configuration | 79 | `src/main.ts`, `src/serve.ts`, `conf/.env.yaml`, `playwright.config.ts` |
| Tests | 110 | `test/app.test.ts` |
| Total | 2,464 | |

Command, from `implementations/putnami/conduit`: each area is
`cat <files> | grep -cv '^\s*$'`, with the files listed above.

## Architecture

One Putnami application serves everything on one port. `api({ prefix: '/api' })` mounts the
file-based REST routes of `src/api/`, `react()` the server-rendered pages of `src/app/`, and
`staticFiles()` the theme from `public/`. `authenticate()`, prepended to `http()`, runs before
every route with two `hmacJwtStrategy`s on one key: `Authorization: Token` (with the pages'
httpOnly `session` cookie as its fallback) and `Bearer`; so `ctx.user` means the same in an
endpoint, a loader and an action. Tokens come from `signHmacJwt`. Protected endpoints use
`.secure()`, and one global `http({ onError })` turns its refusal and the domain's `DomainError`
into the RealWorld `{"errors": {...}}` body, for `/api/` paths only.

The services run raw SQL through `database()` (lists need joins, counts and per-viewer flags);
the users service also uses a `Repository` for plain reads and saves. Pages post `<Form>`s with
`<CsrfInput />` to one `action.ts` per route, dispatching on an `intent` field, and redirect with
303; the favorite buttons of the feeds post to the article's action with a `returnTo` path.
Markdown is rendered on the server with `marked`, raw HTML escaped and unsafe links dropped.
Three inline, versioned migrations create the schema; a small start-up plugin seeds the demo
users once.

## What I could not finish

Nothing in the brief is left. Deviations: the theme files are vendored copies in `public/`, and
the first commit carries attribution trailers that the later ones do not (rewriting the pushed
commit was refused).

## Compared with earlier runs

Read after both suites passed here, with `git show`:
`origin/work/adoring-thompson-4y8k45-putnami-canary` (canary 1, CLI `0.7.2-20261218123356-e1086d477`),
`-canary-2` (CLI `0.7.2-20261218162135-a9356ad1d`) and `-canary-3` (CLI
`0.7.2-20261219120029-c50acfb7f`). This run: CLI `0.8.0-20261221082107-f34c32b57`, packages
`0.8.0-20261221123246-15900aa5a`.

### Frictions

| Friction | Canary 1 | Canary 2 | Canary 3 | This run |
|---|---|---|---|---|
| Shell-completions error in `putnami upgrade` | F1 | F1 | gone | gone |
| No signer for HS256 tokens | F2 | F2 | gone | gone (`signHmacJwt`) |
| HS256 verification only from the `Authorization` header | worked around | worked around | F7 | gone: `hmacJwtStrategy({ cookie })` reads the pages' cookie, documented in `authentication.md` |
| `.secure()` 401 body cannot be reshaped | F4 | F4 | gone | gone (`onError`, documented) |
| `putnami serve` answers on a proxy port | F5 | no cost | gone | gone (`--port 3000`) |
| `useTxConnection()` shown without its arguments | F3 | not met | not met | not met |
| An action returning a web `Response` answers `{}` | F7 | not met | not met | not met (`HttpResponse.redirect().pushHeader()`) |
| `<project>.localhost` does not resolve in Node | F8 | not met | not met | not met (the docs now say to take the `127.0.0.1` address) |
| Theme outside the workspace (`generate.assets`) | F6 | F3 | F1 | not met: copied into `public/` from the start, as `conduit/AGENTS.md` describes `public/` |
| Default CSP blocks the RealWorld head links | handled | F5 | F3 | not met as a cost: the CSP header showed on the first `curl`, `web/doc/configuration.md` gave the option, set before the first E2E run |
| Executable started outside the project folder: static files fail | F11 | not met | F6 | not met: the build now prints `Start it from conduit, its project root, ... or set PUTNAMI_PROJECT_ROOT`, and the skill says it |
| Editor tag input before hydration | – | handled | F8 | not met (the production run passed first time) |
| Migrations of several namespaces run in namespace order | – | not met | F2 | still there (F1), now said by the `putnami-add-table` skill, so it cost no failed run; `database/AI.md` still says "byte order of the name" |
| `@playwright/test` not resolvable from `specs/e2e/` | not logged | F6 | F4 | still there (F3), with no CLI entry point for an E2E suite |
| `putnami test` type-checks a file outside the tsconfig | F10 | F7 | F5 | still there (F4); the project's `tsconfig.json` `exclude` is the way out, which the message does not say |
| `--impacted` finds no baseline on a work branch | F12 | not logged | not logged | still there (F5), no cost |
| `putnami lint` fixes by default | F9 | not logged | not logged | still fixes and names the files; not logged |
| `putnami serve` restarts on every file under the project | – | – | – | new (F2): met because the Playwright config sits in the project this time; cost one E2E run |

Of canary 3's eight frictions, five are gone or no longer cost anything here (the cookie
verifier, the CSP, the static files of the executable, the editor race, the assets outside the
workspace), three remain (migration order, Playwright resolution, the types task's file set),
and one is new (the serve watcher). The migration-order friction remains in the code but the
skill now warns about it, so it cost a name choice instead of a failed start.

### Side by side

| | Canary 1 | Canary 2 | Canary 3 | Canary 4 (this run) |
|---|---|---|---|---|
| Framework version | 0.7.2 canary | 0.7.2 canary | 0.7.2 canary | 0.8.0 canary |
| Hurl (unmodified, 8.0.0) | 157 / 157 (first full run) | 157 / 157 (second full run) | 157 / 157 (first full run) | 157 / 157 (first full run) |
| E2E, `ssr` | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 |
| Project tests | 4 / 4, 73.5% | 9 / 9, 68.8% | 8 / 8, 75.3% | 10 / 10, 68.9% |
| Lint, type-check, production build | pass | pass | pass | pass |
| Agent turns (self-count; the session records hold the exact number) | 145 (session records) | about 110 | about 105 | about 110 |
| Wall time (container clock) | about 37 min | about 33 min | about 29 min | about 27 min (12:47 to 13:14), report and comparison included |
| First source file | +3 min | +3 min | +3 min | +3 min |
| First page served | +6 min (template), +11 min (Conduit) | +7 min (API), +12 min (Conduit) | +6 min (API), +11 min (Conduit) | +6 min (API), +10 min (Conduit) |
| First Hurl file green | +7 min | +7 min | +7 min | +6 min |
| Hurl fully green | +7 min | +8 min | +7 min | +6 min |
| E2E fully green, development server | +27 min | +22 min | +16 min | +20 min |
| E2E fully green, production executable | +33 min | +26 min | +26 min | +24 min |
| Full E2E runs to green | 3 | 2 | 2 dev, 2 production | 2 dev, 1 production |
| Hand-written lines (non-blank) | ~2,450 (blank lines included) | 2,558 | 2,352 | 2,464 |
| Frictions logged | 12 | 7 | 8 | 5 (cost: about 10 minutes in all, F2 the largest at 6) |

The API checkpoint moved one minute earlier, to +6 minutes, with no failed request: everything it
needed (`signHmacJwt`, the `cookie` option, `onError` for the 401) was in the docs the first
time. The development E2E checkpoint is 4 minutes later than canary 3's, all of it the one run
lost to the serve watcher (F2), which canary 3 avoided by keeping its Playwright config at the
workspace root; without that run the first green would have been the first run of fixed code.
The production checkpoint is the earliest of the four, at +24 minutes, because the executable
started cleanly from the project folder and passed on its first E2E run. Fewer frictions were
logged than in any earlier run, and the ones left are all about tooling around a test suite
that lives outside the workspace, not about the framework's runtime API.
