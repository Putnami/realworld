# Report: RealWorld (Conduit) with Putnami TypeScript, canary (run 6)

One application, `conduit/`, in its own Putnami workspace (`implementations/putnami/`), serves
the REST API under `/api`, the server-rendered pages and `/styles.css` from one server, on
PostgreSQL with versioned migrations.

## Versions

| Piece | Version |
|---|---|
| `putnami` CLI | `0.8.0-20261223100606-584b16fd7` (`putnami upgrade --global --channel canary`, from 0.7.1) |
| `@putnami/web`, `@putnami/application`, `@putnami/database`, `@putnami/runtime` | `0.8.0-20261223100606-584b16fd7` |
| Extension `@putnami/typescript`, template `typescript-web-database` | `0.8.0-20261223100606-584b16fd7` |
| Extension `@putnami/dev` | `0.8.0-20261223083045-8e44a2ade` |
| Other dependencies | `marked` 18.4.4 (Markdown), `@playwright/test` 1.63.0 (dev, the version of the preinstalled browser) |

`putnami init conduit --template typescript-web-database --channel canary` created the workspace;
`putnami upgrade --channel canary` inside it found everything up to date.

## Results

| Check | Result |
|---|---|
| Hurl API suite (`specs/api/hurl`, unmodified, Hurl 8.0.0) | 13 / 13 files, 157 / 157 requests, against the development server and against the production executable. The first full run had 11 / 13 files green (the 8-character password rule, and `tagList: null` on update); the second was green |
| Playwright E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`) | 92 passed, 0 failed, 48 skipped (140), twice in a row with `putnami test --projects conduit --e2e`. The skips are the suite's own in `ssr` mode: `error-handling.spec.ts` and `user-fetch-errors.spec.ts` whole, plus single SPA-only tests in `articles`, `auth` and `comments` |
| `putnami lint --projects conduit` | pass (Biome; warnings only: `img` without size, `await` in a loop, one complexity) |
| `putnami test --projects conduit` | 7 / 7 passed on an isolated PostgreSQL that `putnami test` provisions, 64.3% line coverage |
| `putnami build --projects conduit` (type-check) | pass |
| `putnami build --projects conduit --types --compile` | pass: `.putnami/out/conduit/~build/compile/serve.bundled-linux-x64` (118 MB), which served the Hurl suite (157 / 157) and the pages |
| `putnami lint,test,build --impacted --enforce-coverage` | 10 succeeded, 3 cached |

### How the suites were run

From `implementations/putnami/`, with PostgreSQL 16 on `localhost:5432` for the executable
(`putnami serve` and `putnami test` start their own server from the local PostgreSQL install):

```bash
# API suite, on the development server (it provisions its own database)
putnami serve conduit --port 3000
HOST=http://127.0.0.1:3000 ../../specs/api/run-api-tests-hurl.sh

# E2E suite: the CLI serves the app on a free port with a fresh database,
# then runs the Playwright config of the project
putnami test --projects conduit --e2e

# production executable, started from the project folder
putnami build --projects conduit --types --compile
cd conduit && NODE_ENV=production PORT=4100 JWT_SECRET=<secret> \
  DATABASE_URL='postgres://postgres@localhost:5432/conduit_prod?sslmode=disable' \
  ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64 &
HOST=http://127.0.0.1:4100 ../../../specs/api/run-api-tests-hurl.sh
```

`conduit/playwright.config.ts` extends `specs/e2e/playwright.base.ts`, points `testDir` at
`specs/e2e`, and reads `BASE_URL`, which `putnami test --e2e` sets to the address of the app it
serves. It derives `API_BASE` (`${BASE_URL}/api`) and `TEST_MODE=ssr` from it at load time, so
the workers inherit them (F5). The project's `tsconfig.json` excludes the config, so that the
type-check does not follow it into `specs/` (F3; the CLI's message said how). No `NODE_PATH`,
no direct Playwright call: the CLI resolved `@playwright/test` for the spec files outside the
workspace.

The E2E suite was not run against the production executable: `putnami test --e2e` serves the
development build, and the workspace's `AGENTS.md` says never to start Playwright by hand. The
executable passed the Hurl suite and served the pages and `/styles.css`.

## Timeline (UTC, 2026-12-23, container clock)

| Checkpoint | Time | Since start |
|---|---|---|
| Start | 10:54:59 | 0 |
| First source file written (`src/auth/jwt.ts`) | 10:58 | +3 min |
| First page served (the Conduit home page with the seeded articles, and the API) | 11:04:29 | +9.5 min |
| First Hurl file green | 11:04:35 | +9.5 min (11 / 13 files on the first full run) |
| Hurl fully green | 11:05:00 | +10 min (second full run) |
| E2E fully green, development server | 11:23:08 | +28 min |
| Production executable built and Hurl-green | 11:23:50 | +29 min |
| E2E confirmed green after `putnami lint` rewrote 22 files | 11:26:44 | +32 min |
| End (report and comparison written, pull request opened) | 11:31 | +36 min |

Full E2E runs: one stopped after about 10 minutes (F4, F5: users registered on the public demo
API, every test retried, no output), one with 89 passed / 3 failed (two selectors and one
message of my own), one green, one green again after the lint fixes.

## Learning before the first source file

| Read or ran | Rough size |
|---|---|
| `BRIEF.md`, `README.md` of the experiment | 6 KB |
| `putnami --help`, `putnami init --help` | 4 KB |
| Workspace `AGENTS.md` and project `conduit/AGENTS.md` (written by init) | 5 KB |
| `putnami context pack --task web-app --project conduit` (the `build-a-web-app` guide) | 15 KB |
| `AI.md` of `@putnami/application`, `@putnami/web`, `@putnami/database` | 38 KB |
| `doc/authentication.md` of `@putnami/application` (first half) | 9 KB |
| `doc/endpoint-builder.md`, section "Error Handling" (the 422 recipe) | 4 KB |
| The template's sources (`main.ts`, `items/`, pages, `conf/`, `putnami.json`) | 5 KB |
| A `putnami serve conduit` of the bare template (to see it start its own database) | 2 KB of output |
| RealWorld: frontend spec pages, `SELECTORS.md`, `playwright.base.ts`, E2E helpers, `templates.md`, parts of the Hurl files | ~65 KB |

After the first file: `static-files.md` (`generate.assets`, F1), `HttpException`'s type
declaration, `forms-and-actions.md` (cookie on a redirect, CSRF), `document-management.md`
(`<Style href>`), `putnami test --help` and `putnami deps add --help`.

## Code organization

One project, organized by domain, as the template's `AGENTS.md` suggests: the business code
lives in the domain folders (`users/`, `articles/`, `comments/`), as services over repositories;
`src/api/` and `src/app/` hold only routes, which call those services in-process (no HTTP hop
between the pages and the API).

```
conduit/
  src/
    main.ts                composition: plugins, migrations, repositories, services, onError, identity, CSP
    serve.ts               entry point (template)
    auth/                  jwt.ts (HS256 sign, identity strategies, token and user id of a request),
                           session.ts (303 redirect that sets or clears the httpOnly cookie)
    users/                 users.table.ts (users, follows; migration), users.service.ts
                           (register, login, settings, profiles, follows, field validation)
    articles/              articles.table.ts (articles with a text[] tag list, favorites; migration),
                           articles.service.ts (feeds in SQL, slugs, author rules, favorites, tags), slug.ts
    comments/              comments.table.ts, comments.service.ts
    seed/                  seed.migrations.ts (johndoe, three articles, a comment; a versioned migration)
    markdown/              marked with raw HTML escaped and unsafe URLs dropped
    lib/                   errors.ts (AppError: status + {"errors": {...}}, onError mapping),
                           form.ts (action errors -> invalid(), form fields), request.ts, article-form.ts
    api/                   19 REST routes under /api, one file per method, thin wrappers
    app/                   the pages: page.tsx, loader.ts, action.ts per route (32 files)
    ui/                    React components the pages share (home feed, article list, article
                           actions, profile, editor, error list) and pure formatting helpers
  test/                    app.test.ts (API and pages on a migrated database), markdown.test.ts (pure rules)
  public/                  styles.css, default-avatar.svg (copies of assets/, F1)
  playwright.config.ts     the E2E suite, run by putnami test --e2e
```

## Code size

Hand-written, non-blank lines; generated (`schema/http-routes.json`, `infra/`, `.gen/`) and
vendored (`public/`) files excluded. Formatted by `putnami lint` (Biome), which breaks JSX over
several lines.

| Area | Lines | Files |
|---|---|---|
| API | 200 | `src/api/**` (19 routes) |
| Pages | 1,168 | `src/app/**` (706), `src/ui/**` (462) |
| Domain | 529 | `src/*/*.service.ts`, `src/articles/slug.ts`, the domain `index.ts` files, `src/markdown/*`, `src/lib/*` |
| Database | 171 | `src/*/*.table.ts` (tables and migrations), `src/seed/*` |
| Auth | 48 | `src/auth/*` |
| Configuration | 84 | `src/main.ts`, `src/serve.ts`, `conf/.env.yaml`, `putnami.json`, `tsconfig.json`, `playwright.config.ts` |
| Tests | 92 | `test/*.ts` |
| Total | 2,292 | |

Command, from `implementations/putnami/conduit`: each area is
`cat <files> | grep -cv '^\s*$'` over the files listed above, for example
`cat $(find src/api -name '*.ts') | grep -cv '^\s*$'`. The database SQL of the feed queries
sits in the services (`articles.service.ts`, `comments.service.ts`), so it counts as domain here;
canary 5 kept it in separate repository files counted as database.

## Architecture

- **One application**, the template's: `application().use(http({ onError }).prepend(identity()))`,
  `sql({ autoApply: true })` with four inline migration sources, `api({ prefix: '/api' })`,
  `staticFiles()` and `react({ securityHeaders: { contentSecurityPolicy } })`. File-based routes
  for both the API (`src/api`) and the pages (`src/app`).
- **Errors**: services validate their input and throw an `AppError(status, errors)`, a subclass of
  the framework's `HttpException`; the global `onError` answers it as `{"errors": ...}` and turns
  the 401 of `.secure()` into `{"errors":{"token":["is missing"]}}`. Page actions catch the same
  error and render the form again with `invalid(...)` (422), shown in `.error-messages`. The
  API reads bodies without a `.body()` schema, because RealWorld wants its own messages
  (`can't be blank`, `is invalid`).
- **Auth**: one `authenticate()` with `hmacJwtStrategy` for `Authorization: Token`, `Bearer`, and
  the httpOnly `conduit_session` cookie that the login, register and logout actions set with
  `HttpResponse.redirect().pushHeader('Set-Cookie', ...)`. `signHmacJwt` issues the tokens;
  `ctx.user.sub` is the user id in API routes, loaders and actions alike.
- **Data**: `Table()` declarations and injected repositories for the simple reads and writes
  (`get`, `findOne`, `save`, `delete`, `exists`), and the repository's `sql` tag for inserts with
  `SERIAL` ids and for the feed query (author, favorites count, favorited, following and the
  total in one statement, `COUNT(*) OVER ()`).
- **Pages**: SSR with progressive enhancement. Every button is a form posting an `intent` to an
  action (the article page's action also takes the favorites of the list previews, with a
  `returnTo`), answered with a 303 redirect, so they work without JavaScript. Only the editor's tag
  input needs hydration (Enter adds a tag pill); a typed but not added tag is still saved.
- **Markdown**: rendered in the loader with `marked`, raw HTML escaped and unsafe links dropped.
- **Seed**: a versioned migration (bcrypt hash computed once), so it runs once on every database,
  test databases included.

## What I could not finish

Nothing of the brief is left. Not covered by the suites, and left as is: the debug interface
`window.__conduit_debug__` (only the SPA-mode tests read it, and the token is not client-side in
this design), the E2E suite against the production executable (see above), and the lint warnings
listed above.

## Compared with earlier runs

Read after both suites passed here, with `git show` of `implementations/putnami/FRICTIONS.md` and
`REPORT.md` on `origin/work/adoring-thompson-4y8k45-putnami-canary` (canary 1), `-canary-2`,
`-canary-3`, `-canary-4` and `-canary-5`. Canary 1 to 3 ran 0.7.2 canaries, canary 4 ran
packages `0.8.0-20261221123246-15900aa5a`, canary 5 `0.8.0-20261222135559-f2e743d7c`; this run
(canary 6) ran `0.8.0-20261223100606-584b16fd7`.

### Frictions

| Friction | C1 | C2 | C3 | C4 | C5 | C6 (this run) |
|---|---|---|---|---|---|---|
| Shell-completions error in `putnami upgrade` | F1 | F1 | gone | gone | gone | gone |
| No signer for HS256 tokens | F2 | F2 | gone | gone | gone | gone (`signHmacJwt`) |
| HS256 only from the `Authorization` header | worked around | worked around | F7 | gone | gone | gone (`hmacJwtStrategy({ cookie })`) |
| `.secure()` 401 body cannot be reshaped | F4 | F4 | gone | gone | gone | gone (`onError`, documented) |
| `putnami serve` answers on a proxy port | F5 | no cost | gone | gone | gone | gone (`--port 3000`) |
| `useTxConnection()` shown without its arguments | F3 | – | – | – | not met | not met |
| An action returning a web `Response` answers `{}` | F7 | – | – | – | not met | not met (`HttpResponse.redirect().pushHeader()` worked first time) |
| `<project>.localhost` does not resolve in Node | F8 | – | – | – | not met | not met |
| Theme outside the workspace (`generate.assets`) | F6 | F3 | F1 | no cost | F1, no cost | still there (F1), no cost: copied into `public/` |
| Default CSP blocks the RealWorld head links | handled | F5 | F3 | no cost | F7 | gone as a cost: the `build-a-web-app` guide now has a section with the whole policy, written before the first serve |
| Executable started outside the project folder | F11 | – | F6 | gone | not met | not met (the build output says to start it from the project folder) |
| Editor tag input before hydration | – | handled | F8 | – | not met | not met |
| Migrations of several namespaces run in namespace order | – | – | F2 | F1 | gone | gone (namespaces `users`, `articles`, `comments`, `seed` applied in name order) |
| `@playwright/test` not resolvable from `specs/e2e/`, no CLI entry point for E2E | not logged | F6 | F4 | F3 | F5 | gone: `putnami test --e2e` serves the app on a fresh database and runs the suite outside the workspace, no `NODE_PATH` |
| `putnami test` type-checks the Playwright config's import | F10 | F7 | F5 | F4 | no cost | still there (F3), one turn: the message names the fix |
| `--impacted` finds no baseline on a work branch | F12 | not logged | not logged | F5 | gone | gone |
| `putnami lint` fixes by default | F9 | not logged | not logged | not logged | F6 | not a cost: run with `--fix=false` first, as `AGENTS.md` says, then fixed on purpose |
| `putnami serve` restarts on every file under the project | – | – | – | F2 | not met | not met (the E2E step writes under `.putnami/out`) |
| `putnami serve` does not name its database | – | – | – | – | F2 | gone: it prints the database URL and a `psql` line |
| Strict tsconfig refuses `claims.sub` | – | – | – | – | F3 | not met (read through a helper typed `{ sub?: unknown }`) |
| `serve --watch` stuck after `deps add` while running | – | – | – | – | F4 | not met (the dependencies were added with no server running) |
| `public/` not served until `staticFiles()` | – | – | – | – | – | new (F2), 1 turn; documented in the project `AGENTS.md`, missed |
| `--e2e` silent while it runs, `-t` ignored | – | – | – | – | – | new (F4), the costliest here: ~12 minutes |
| `API_BASE` must be derived from the port `--e2e` picks | – | – | – | – | – | new (F5), with the new `--e2e` entry point |

Of canary 5's seven frictions, four are gone or not met because the tooling changed (the database
is named, the CSP is in the guide, the E2E entry point exists, the lint was run as `AGENTS.md`
says), and two were not met by this run's path (`claims.sub`, the watcher during `deps add`). The
theme outside the workspace stays, at no cost. Three frictions are new, and two of them come with
the new `putnami test --e2e` entry point: it removes the `NODE_PATH` and the hand-started
Playwright of every earlier run, but its run is silent until the end, so one misconfigured run
(F5) cost about 12 minutes before I looked at the result files.

### Side by side

| | C1 | C2 | C3 | C4 | C5 | C6 (this run) |
|---|---|---|---|---|---|---|
| Framework version | 0.7.2 canary | 0.7.2 canary | 0.7.2 canary | 0.8.0 canary (`…1221`) | 0.8.0 canary (`…1222`) | 0.8.0 canary (`…1223100606`) |
| Hurl (unmodified, 8.0.0) | 157 / 157 (first full run) | 157 / 157 (second) | 157 / 157 (first) | 157 / 157 (first) | 157 / 157 (second) | 157 / 157 (second; the first had 2 / 13 files failing on two rules of the spec I missed) |
| E2E, `ssr` | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 | 92 / 0 / 48 |
| E2E on the production executable | yes | yes | yes | yes | yes | no (Hurl only, see above) |
| Project tests | 4 / 4, 73.5% | 9 / 9, 68.8% | 8 / 8, 75.3% | 10 / 10, 68.9% | 8 / 8, 76.5% | 7 / 7, 64.3% |
| Lint, type-check, production build | pass | pass | pass | pass | pass | pass |
| Agent turns (self-count; the session records hold the exact number) | 145 (session records) | about 110 | about 105 | about 110 | about 105 | about 100 |
| Wall time (container clock) | about 37 min | about 33 min | about 29 min | about 27 min | about 34 min | about 36 min (10:55 to 11:31), report and comparison included |
| First source file | +3 min | +3 min | +3 min | +3 min | +2 min | +3 min |
| First page served | +6 / +11 min | +7 / +12 min | +6 / +11 min | +6 / +10 min | +9 min | +9.5 min (API and Conduit together) |
| First Hurl file green | +7 min | +7 min | +7 min | +6 min | +9 min | +9.5 min |
| Hurl fully green | +7 min | +8 min | +7 min | +6 min | +9 min | +10 min |
| E2E fully green, development server | +27 min | +22 min | +16 min | +20 min | +22 min | +28 min |
| Production executable green (its suites) | +33 min | +26 min | +26 min | +24 min | +26 min | +29 min (Hurl) |
| Full E2E runs to green | 3 | 2 | 2 dev, 2 production | 2 dev, 1 production | 3 dev, 1 production (+1) | 3 dev (one stopped after 10 min), +1 confirmation |
| Hand-written lines (non-blank) | ~2,450 (blank lines included) | 2,558 | 2,352 | 2,464 | 2,522 | 2,292 |
| Frictions logged | 12 | 7 | 8 | 5 | 7 | 5 (cost: about 15 minutes in all, F4 and F5 together about 12) |

The framework itself needed no workaround again: authentication, cookies on redirects, error
reshaping, migrations across domains, the compiled executable and the type-check of 80 files all
worked on the first try (the whole API and every page type-checked on the first build). The API
and the pages came up together at +9.5 minutes, as in canary 5, because both were written before
the first serve. What made this run slower to E2E green than canary 5 is one E2E run: the new
`putnami test --e2e` entry point is a real improvement (no `NODE_PATH`, no second terminal, a
fresh database each run, 2.6 minutes for the suite), but it shows nothing until it ends, so a run
broken by one missing variable (`API_BASE`) ran its retries for ten minutes before I stopped it.
With that run removed, E2E green would have been about +16 minutes, the best of the six runs.
The code is the smallest of the six (2,292 lines), mostly because the feed SQL lives in one
service query instead of separate repository files, and the shared components are fewer.
