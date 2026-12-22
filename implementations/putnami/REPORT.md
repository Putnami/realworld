# Report: RealWorld (Conduit) with Putnami TypeScript, canary

One application, `conduit/`, in its own Putnami workspace (`implementations/putnami/`), serves
the REST API under `/api`, the server-rendered pages and `/styles.css` from one server, on
PostgreSQL with versioned migrations.

## Versions

| Piece | Version |
|---|---|
| `putnami` CLI | `0.8.0-20261222125010-ab276918e` (`putnami upgrade --global --channel canary`) |
| `@putnami/web`, `@putnami/application`, `@putnami/database`, `@putnami/runtime` | `0.8.0-20261222135559-f2e743d7c` |
| Extension `@putnami/typescript`, template `typescript-web-database` | `0.8.0-20261222135559-f2e743d7c` |
| Extension `@putnami/dev` | `0.8.0-20261222110823-4b1b7f687` |
| Other dependencies | `marked` 18.4.4 (Markdown), `@playwright/test` 1.63.0 (dev, the version of the preinstalled browser) |

`putnami init conduit --template typescript-web-database --channel canary` created the workspace;
`putnami upgrade --channel canary` inside it found everything up to date.

## Results

| Check | Result |
|---|---|
| Hurl API suite (`specs/api/hurl`, unmodified, Hurl 8.0.0) | 13 / 13 files, 157 / 157 requests, against the development server and against the production executable. The first full run had 8 / 13 files green (two causes: the article id leaked into list items, and the 8-character password rule); the second was green |
| Playwright E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`, `--retries 0`) | 92 passed, 0 failed, 48 skipped, on the development server and on the production executable. The skips are the suite's own in `ssr` mode: `error-handling.spec.ts` and `user-fetch-errors.spec.ts` whole, plus single SPA-only tests in `articles`, `auth` and `comments` |
| `putnami lint --projects conduit` | pass (Biome; warnings only: `img` without size, `await` in a loop, one complexity) |
| `putnami test --projects conduit` | 8 / 8 passed on an isolated PostgreSQL that `putnami test` provisions, 76.5% line coverage |
| `putnami build --projects conduit` (type-check) | pass |
| `putnami build --projects conduit --types --compile` | pass: `.putnami/out/conduit/~build/compile/serve.bundled-linux-x64`, which served both suites |
| `putnami lint,test,build --impacted --enforce-coverage` | 13 / 13 tasks succeeded |

### How the suites were run

From `implementations/putnami/`, with PostgreSQL 16 on `localhost:5432`:

```bash
# development server (it provisions its own database): http://127.0.0.1:3000
putnami serve conduit --port 3000

# or the production executable, started from the project folder
putnami build --projects conduit --types --compile
cd conduit && NODE_ENV=production PORT=8080 JWT_SECRET=<secret> \
  DATABASE_URL='postgres://postgres@localhost:5432/conduit_prod?sslmode=disable' \
  ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64 &

# API suite
HOST=http://127.0.0.1:8080 ../../specs/api/run-api-tests-hurl.sh

# E2E suite, from conduit/
BASE_URL=http://127.0.0.1:8080 NODE_PATH=$PWD/node_modules TEST_MODE=ssr \
  API_BASE=http://127.0.0.1:8080/api node_modules/.bin/playwright test --trace off --retries 0
```

`conduit/playwright.config.ts` extends `specs/e2e/playwright.base.ts`, points `testDir` at
`specs/e2e`, writes its output under `.gen/playwright` (ignored by Git and by the watcher) and
reads `BASE_URL` (default `http://127.0.0.1:3000`). It starts no server: the app runs beside it.
`NODE_PATH` lets the spec files, which live outside the workspace, resolve `@playwright/test`
(F5). The project's `tsconfig.json` excludes the config, so that `putnami test`'s type-check does
not follow it into `specs/` (the CLI's message said how).

## Timeline (UTC, 2026-12-22, container clock)

| Checkpoint | Time | Since start |
|---|---|---|
| Start | 14:04:53 | 0 |
| First source file written (`src/domain/errors.ts`) | 14:07:03 | +2 min |
| First page served (the Conduit home page with the seeded articles, and the API) | 14:13:39 | +9 min |
| First Hurl file green | 14:13:49 | +9 min (8 / 13 files on the first full run) |
| Hurl fully green | 14:14:03 | +9 min (second full run) |
| E2E fully green, development server | 14:26:38 | +22 min |
| E2E fully green, production executable | 14:30:28 | +26 min (and 14:34:31 after the CSP fix of F7) |
| End (report and comparison written) | 14:39 | +34 min |

Full E2E runs: one lost to F4 (the watcher stuck after a dependency was added, every test timing
out), one with 85 / 7, one green on the development server, one green on the production
executable, and one more on the production executable after the policy change of F7.

## Learning before the first source file

| Read or ran | Rough size |
|---|---|
| `BRIEF.md`, `README.md` of the experiment | 6 KB |
| `putnami --help`, `putnami init --help` | 4 KB |
| Workspace `AGENTS.md` and project `conduit/AGENTS.md` (written by init) | 5 KB |
| `putnami context pack --task web-app --project conduit` (the `build-a-web-app` guide) | 15 KB |
| `AI.md` of `@putnami/application`, `@putnami/web`, `@putnami/database` | 33 KB |
| `doc/authentication.md` of `@putnami/application` | 11 KB |
| The template's sources (`main.ts`, `items/`, pages) | 4 KB |
| RealWorld: frontend spec pages, `SELECTORS.md`, `playwright.base.ts`, E2E helpers, `templates.md`, parts of the Hurl files | ~60 KB |

After the first file: `security.md` (origin guard, CSRF), `endpoint-builder.md` (error handling),
`static-files.md`, `repository.md`, `forms-and-actions.md` (cookie on a redirect),
`document-management.md` (`<Style href>`), the `putnami-test-with-database` and
`putnami-build-for-production` skills, and `web/doc/configuration.md` (CSP).

## Code organization

One project, organized by domain, as the template's `AGENTS.md` suggests: business code lives in
the domain folders; `src/api/` and `src/app/` hold only routes.

```
conduit/
  src/
    main.ts                  composition: plugins, migrations, providers, onError, identity, CSP
    serve.ts                 entry point (template)
    domain/                  errors.ts (ConduitError: status + {"errors": {...}}), validation.ts
    users/                   users.table.ts (users, follows; migration), users.repository.ts,
                             users.service.ts (register, login, settings, profiles, follows)
    articles/                articles.table.ts (articles, tags, favorites; migration),
                             articles.repository.ts (feeds and article reads in SQL),
                             articles.service.ts (slugs, author rules, favorites, tags), paging.ts
    comments/                comments.table.ts, comments.repository.ts, comments.service.ts
    auth/                    jwt.ts (sign, verify, cookie name), viewer.ts (ctx.user -> id),
                             session.ts (redirect with the session cookie, form failures)
    seed/                    seed.migrations.ts (johndoe, three articles, a comment; a versioned migration)
    lib/                     types.ts (shapes shared with the pages), avatar.ts, markdown.ts
    api/                     19 REST routes under /api, one file per method, thin wrappers
    app/                     the pages: page.tsx, loader.ts, action.ts per route (29 files)
    components/              React components the pages share (feed, home, profile, editor, errors)
    pages/                   server-side page data (home, profile) and editor form parsing
  test/                      domain.test.ts (pure rules), app.test.ts (API and pages on a migrated database)
  public/                    styles.css, default-avatar.svg (copies of assets/, F1)
  playwright.config.ts       the E2E suite
```

The API routes and the page loaders and actions call the same three services in-process; there
is no HTTP hop between the pages and the API.

## Code size

Hand-written, non-blank lines; generated (`schema/http-routes.json`, `infra/`, `.gen/`) and
vendored (`public/`) files excluded. Formatted by `putnami lint` (Biome), which breaks JSX over
several lines.

| Area | Lines | Files |
|---|---|---|
| API | 218 | `src/api/**` (19 routes), `src/articles/paging.ts` |
| Pages | 1,306 | `src/app/**` (837), `src/components/**` (381), `src/pages/**` (88) |
| Domain | 328 | `src/domain/*.ts`, `src/*/*.service.ts`, `src/lib/*.ts` |
| Database | 420 | `src/*/*.table.ts` (tables and migrations: 130), `src/*/*.repository.ts` (SQL: 224), `src/seed/*.ts` (66) |
| Auth | 47 | `src/auth/*.ts` |
| Configuration | 118 | `src/main.ts`, `src/serve.ts`, `conf/.env.yaml`, `putnami.json`, `tsconfig.json`, `playwright.config.ts` |
| Tests | 85 | `test/*.ts` |
| Total | 2,522 | |

Command, from `implementations/putnami/conduit`: each area is
`cat <files> | grep -cv '^\s*$'` over the files listed above, for example
`cat $(find src/api -type f) src/articles/paging.ts | grep -cv '^\s*$'`.

## Architecture

- **One application**, the template's: `application().use(http({ onError }).prepend(identity))`,
  `sql({ autoApply: true })` with four inline migration sources, `api({ prefix: '/api' })`,
  `staticFiles()` and `react(...)`. File-based routes for both the API (`src/api`) and the pages
  (`src/app`).
- **Errors**: services throw a `ConduitError(status, errors)`; the global `onError` answers it as
  `{"errors": ...}`, and also reshapes the 401 of `.secure()` and the framework's 400 on bad
  input. Pages catch the same error in their actions and render the form again with
  `invalid(...)` (422), shown in `.error-messages`.
- **Auth**: one `authenticate()` with `hmacJwtStrategy` for `Authorization: Token`, `Bearer`, and
  the httpOnly `jwtToken` cookie the login, register and logout actions set. `signHmacJwt` issues
  the tokens; `ctx.user.sub` is the user id in API routes, loaders and actions alike.
- **Data**: tables declared with `Table()` for the simple writes (`save`, `get`, `findOne`), and
  repositories with raw SQL for the feed queries (tags, favorites, follows, counts in one query).
- **Pages**: SSR with progressive enhancement. Each page's buttons are forms posting an `intent`
  to the page's action (favorite, follow, delete, comment), answered with a 303 redirect, so they
  also work without JavaScript. Only the editor's tag input needs hydration (Enter adds a tag).
- **Markdown**: rendered in the loader with `marked`, raw HTML escaped and unsafe links dropped.
- **Seed**: a versioned migration, so it runs once on every database, test databases included.

## What I could not finish

Nothing of the brief is left. Not covered by the suites, and left as is: the debug interface
`window.__conduit_debug__` (only the SPA-mode tests read it, and the token is not client-side
in this design), and the lint warnings listed above.

## Compared with earlier runs

Read after both suites passed here, with `git show` of `implementations/putnami/FRICTIONS.md` and
`REPORT.md` on `origin/work/adoring-thompson-4y8k45-putnami-canary` (canary 1),
`-canary-2`, `-canary-3` and `-canary-4`. Canary 1 to 3 ran 0.7.2 canaries, canary 4 ran
packages `0.8.0-20261221123246-15900aa5a`; this run (canary 5) ran `0.8.0-20261222135559-f2e743d7c`.

### Frictions

| Friction | Canary 1 | Canary 2 | Canary 3 | Canary 4 | Canary 5 (this run) |
|---|---|---|---|---|---|
| Shell-completions error in `putnami upgrade` | F1 | F1 | gone | gone | gone ("Shell completions refreshed") |
| No signer for HS256 tokens | F2 | F2 | gone | gone | gone (`signHmacJwt`) |
| HS256 only from the `Authorization` header | worked around | worked around | F7 | gone | gone (`hmacJwtStrategy({ cookie })`) |
| `.secure()` 401 body cannot be reshaped | F4 | F4 | gone | gone | gone (`onError`, documented) |
| `putnami serve` answers on a proxy port | F5 | no cost | gone | gone | gone (`--port 3000`) |
| `useTxConnection()` shown without its arguments | F3 | – | – | – | not met |
| An action returning a web `Response` answers `{}` | F7 | – | – | – | not met (`HttpResponse.redirect().pushHeader()` worked first time) |
| `<project>.localhost` does not resolve in Node | F8 | – | – | – | not met (the docs say to take the `127.0.0.1` address) |
| Theme outside the workspace (`generate.assets`) | F6 | F3 | F1 | no cost | still there (F1), no cost: copied into `public/` |
| Default CSP blocks the RealWorld head links | handled | F5 | F3 | no cost | still there (F7): the dev server warns, but inside the request log, and I missed it until the comparison; `img-src` for avatars is not warned about |
| Executable started outside the project folder | F11 | – | F6 | gone | not met (started from the project folder, as the skill says) |
| Editor tag input before hydration | – | handled | F8 | – | not met (production E2E green on its first run) |
| Migrations of several namespaces run in namespace order | – | – | F2 | F1 | gone: namespaces `users`, `articles`, `comments`, `seed` (alphabetically wrong for the foreign keys) applied in migration-name order |
| `@playwright/test` not resolvable from `specs/e2e/` / no CLI entry point for E2E | not logged | F6 | F4 | F3 | still there (F5) |
| `putnami test` type-checks a file outside the tsconfig | F10 | F7 | F5 | F4 | no longer a cost: the CLI message now names the fix (`exclude` in the project's `tsconfig.json`); one build cycle, not logged |
| `--impacted` finds no baseline on a work branch | F12 | not logged | not logged | F5 | gone: the run compared against `origin/work/adoring-thompson-4y8k45` |
| `putnami lint` fixes by default | F9 | not logged | not logged | not logged | still there (F6): it rewrote files under the running dev server during an E2E run |
| `putnami serve` restarts on every file under the project | – | – | – | F2 | not met (Playwright output under the ignored `.gen/`) |
| `putnami serve` does not name its database | – | – | – | – | new (F2), about one minute |
| Strict tsconfig refuses `claims.sub` (guide uses the dot form) | – | – | – | – | new (F3), one build cycle |
| `serve --watch` stuck after `deps add` while running | – | – | – | – | new (F4), the costliest here: one full E2E run and ~4 minutes |

Of canary 4's five frictions, two are gone (migration order, `--impacted` baseline), one is no
longer a cost (the type-check message), one was avoided (the watcher and test reports), and one
remains (Playwright). Three are new, all small or tooling-only (F2, F3, F4); F6 and F7 are old
frictions earlier runs met without logging them or at no cost.

### Side by side

| | Canary 1 | Canary 2 | Canary 3 | Canary 4 | Canary 5 (this run) |
|---|---|---|---|---|---|
| Framework version | 0.7.2 canary | 0.7.2 canary | 0.7.2 canary | 0.8.0 canary | 0.8.0 canary (`20261222135559`) |
| Hurl (unmodified, 8.0.0) | 157 / 157 (first full run) | 157 / 157 (second full run) | 157 / 157 (first full run) | 157 / 157 (first full run) | 157 / 157 (second full run; the first had 5 / 13 files failing on two causes of my own) |
| E2E, `ssr` | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 |
| Project tests | 4 / 4, 73.5% | 9 / 9, 68.8% | 8 / 8, 75.3% | 10 / 10, 68.9% | 8 / 8, 76.5% |
| Lint, type-check, production build | pass | pass | pass | pass | pass |
| Agent turns (self-count; the session records hold the exact number) | 145 (session records) | about 110 | about 105 | about 110 | about 105 |
| Wall time (container clock) | about 37 min | about 33 min | about 29 min | about 27 min | about 34 min (14:05 to 14:39), report and comparison included |
| First source file | +3 min | +3 min | +3 min | +3 min | +2 min |
| First page served | +6 min (template), +11 min (Conduit) | +7 min (API), +12 min (Conduit) | +6 min (API), +11 min (Conduit) | +6 min (API), +10 min (Conduit) | +9 min (API and Conduit together) |
| First Hurl file green | +7 min | +7 min | +7 min | +6 min | +9 min |
| Hurl fully green | +7 min | +8 min | +7 min | +6 min | +9 min |
| E2E fully green, development server | +27 min | +22 min | +16 min | +20 min | +22 min |
| E2E fully green, production executable | +33 min | +26 min | +26 min | +24 min | +26 min |
| Full E2E runs to green | 3 | 2 | 2 dev, 2 production | 2 dev, 1 production | 3 dev (one lost to F4), 1 production (+1 after F7) |
| Hand-written lines (non-blank) | ~2,450 (blank lines included) | 2,558 | 2,352 | 2,464 | 2,522 |
| Frictions logged | 12 | 7 | 8 | 5 | 7 (cost: about 15 minutes in all, F4 and F7 the largest) |

This run wrote the API and the pages before starting the server, so the first page and the API
came up together at +9 minutes instead of an API at +6 and pages at +10; Hurl went green one
run later than canary 4 for two causes of my own (a leaked `id` field, the password length rule),
not the framework's. The development E2E checkpoint, +22 minutes, carries one run lost to F4 and
one run with seven failures of my own (selectors, the empty-feed message, the feed redirect); the
production executable passed on its first run, as in canary 4. The runtime API needed no
workaround at all: authentication, cookies, error reshaping, migrations across domains and the
compiled executable all worked as documented on the first try. What cost time is the tooling
around the run (a watcher that does not recover from a concurrent install, a lint that writes,
the CSP warning drowned in the request log, and a Playwright suite outside the workspace), and
the wall time is longer than canary 4 mostly because of the extra E2E runs and the late CSP fix.
