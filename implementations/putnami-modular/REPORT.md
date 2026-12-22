# Report: RealWorld as a Putnami modular monolith (canary)

Framework: Putnami TypeScript, canary channel.

| Component | Version |
|---|---|
| `putnami` CLI | `0.8.0-20261222125010-ab276918e` |
| `@putnami/web`, `@putnami/application`, `@putnami/database`, `@putnami/runtime` | `0.8.0-20261222135559-f2e743d7c` |
| `@putnami/typescript` extension, `typescript-web-database` template | `0.8.0-20261222135559-f2e743d7c` |
| `@putnami/dev` extension, `typescript-library` template | `0.8.0-20261222110823-4b1b7f687` |

## Results

| Check | Result |
|---|---|
| Hurl, unmodified (`specs/api/run-api-tests-hurl.sh`, Hurl 8.0.0) | 13 / 13 files, 157 / 157 requests |
| E2E, unmodified, `TEST_MODE=ssr` | 92 passed, 0 failed, 48 skipped (skipped by the suite itself in `ssr` mode) |
| Lint (`putnami lint`) | pass, 5 projects |
| Type-check and tests (`putnami test`) | pass: identity 3, profiles 2, articles 2, comments 1, conduit 3 (11 tests), each against its own isolated database |
| Production build (`putnami build --projects conduit --types --compile`) | pass: one executable, `serve.bundled-linux-x64` (113 MB) |

Both suites ran green against the production executable, started with its own
PostgreSQL 16, not against the development server.

## Timeline (UTC, 2026-12-22)

| Checkpoint | Time | From start |
|---|---|---|
| Start | 14:04:56 | 0 |
| First source file written (`libs/identity/src/users.table.ts`) | 14:08 | +3 min |
| First page served (`putnami serve conduit`, `/` and `/api/tags`) | 14:14 | +9 min |
| First Hurl file green | 14:14 | +9 min |
| Hurl fully green (157/157, first run) | 14:14 | +10 min |
| E2E fully green (production executable) | 14:31 | +26 min |
| Brief done (report written, pushed) | 14:33 | +28 min |

The four domain libraries were written and tested (each green on its first or
second `putnami test`) between 14:08 and 14:12, before the application project
had any code.

## Learning: what was read before the first source file

| Source | Size, roughly |
|---|---|
| `putnami init` output (layout, next steps, "before you code, read") | 2 KB |
| Workspace `AGENTS.md`, `apps/conduit/AGENTS.md` | 2.4 KB + 3 KB |
| `putnami context pack --task web-app --project conduit` (`build-a-web-app.md`) | 15 KB |
| `@putnami/application` `AI.md` | 13 KB |
| `@putnami/application` `doc/plugins.md` (module composition, a plugin that resolves a provider at start) | 18 KB |
| `@putnami/database` `AI.md` (`ownTables`, `provision`, raw SQL) | 12 KB |
| `@putnami/database` `doc/test-database.md`, section "In a library that owns tables and migrations" | 10 KB |
| `@putnami/web` `AI.md` | 12.6 KB |
| `@putnami/application` `doc/authentication.md` (`hmacJwtStrategy` with `scheme`, `cookie`; shaping the 401) | 12 KB |
| putnami.dev: `llms.txt` (searched), "Share code between projects", TypeScript "Build, test and lint" (searched) | 24 KB + 3 KB + 4.5 KB |
| `@putnami/runtime` `doc/dependency-injection.md` (searched for tags) | 2 KB read |
| `putnami init --help`, `projects --help`, `projects create --help`, `deps add --help`, `projects tag --help` | 6 KB |
| The spec: Hurl files, `SELECTORS.md`, frontend templates and routing, E2E helpers | about 60 KB |

Read later, while building: `@putnami/application` `doc/testing.md` "Test a
domain module" (how a library's test starts its module with the modules of its
dependencies), the `HttpException` declaration, `onError` in
`doc/http-server.md` and `doc/endpoint-builder.md`, `doc/document-management.md`
(`<Style href>`), `doc/forms-and-actions.md` (set a cookie on a redirect) and
the `putnami-build-for-production` skill.

## Code

Hand-written lines, blank lines excluded, generated files (`.gen/`, `schema/`,
`infra/requirements.json`), the vendored theme (`public/styles.css`) and the
managed agent files excluded:

| Area | Lines |
|---|---|
| `identity` (users, registration, login, hashing, JWT, error helper) | 204 |
| `profiles` (follows) | 96 |
| `articles` (articles, tags, favorites, feed) | 321 |
| `comments` | 129 |
| Application: API endpoints (`src/api/`) | 169 |
| Application: pages, loaders, actions, components | 1,172 |
| Application: composition, session, forms, Markdown, seed (`src/main.ts`, `src/lib/`) | 232 |
| Tests (5 projects) | 300 |
| Config: `playwright.config.ts`, `public/app.css` | 44 |
| **Total** | **~2,670** (2,323 of source, 300 of tests) |

Counted with
`find <project>/<src|test> -name '*.ts' -o -name '*.tsx' | xargs cat | grep -cv '^\s*$'`
per project and folder.

## Architecture

```
$ putnami projects deps <project>
conduit   -> articles, comments, identity, profiles
comments  -> articles, identity, profiles
articles  -> identity, profiles
profiles  -> identity
identity  -> (none)
```

- **Four domain libraries** under `libs/`, cut as the brief suggests, because
  RealWorld's data falls into those four groups and each group has one owner:
  `identity` (users, passwords, tokens), `profiles` (follows), `articles`
  (articles, tags, favorites: a favorite has no meaning without its article,
  and the article answer carries the count), `comments`.
- Each library exports one module: `module(name).require(...)` names the
  public services it needs from the domains below it, `.use(ownTables(...))`
  claims its tables, `.use(<domain>Migrations)` contributes its migrations, the
  repositories are registered `visibility: 'private'` and the one service
  `visibility: 'public'`. The package exports only its entry point, so no other
  project can import a table or a repository.
- No table references another domain's table: a user, an author or an article
  is an id. A domain asks another for what it needs (`IdentityService.byIds`,
  `ProfileService.profilesOf`, `ProfileService.followeeIds`,
  `ArticleService.idOf`). Deleting an article deletes its comments through
  `ArticleService.onDeleted(listener)`: `comments` subscribes, `articles` does
  not know `comments` exists. A small plugin of the comments module resolves
  `CommentService` at start so the subscription exists before any request.
- `identity` also exports `domainError(status, field, message)` and
  `fieldErrors(error)`: domain rules throw a framework `HttpException` whose
  body is the RealWorld `{"errors": {...}}`. It is the only shared code, and it
  sits in the lowest domain because every other domain depends on it already.
- **One application project**, `apps/conduit`, composes the four modules,
  `authenticate()` with `hmacJwtStrategy` (scheme `Token`, then `Bearer`, and
  the `conduit_session` cookie for pages), `sql({ autoApply: true })`,
  `api({ prefix: '/api' })`, `staticFiles()` for `/styles.css` and `react()`.
  Endpoints and page loaders and actions are thin: they inject the same public
  services. An `onError` of `http()`, scoped to `/api/`, shapes the API errors;
  page actions turn the same errors into the form's error list.
- The demo seed (`johndoe`, three articles) is a plugin that writes through
  `IdentityService` and `ArticleService` at start, once.

### How the migrations of the modules are ordered

Each domain declares its migrations inline (`sqlSourceInline`, one namespace
per domain). Putnami applies them once each, in byte order of the migration
name, whatever the namespace, and records them in the `migration` schema. The
names carry the domain order in their timestamp:
`20261222000100-identity-…`, `20261222000200-profiles-…`,
`20261222000300-articles-…`, `20261222000301-articles-…`,
`20261222000400-comments-…`. Only one foreign key exists, `favorites` to
`articles`, inside the articles domain, so the cross-domain order does not
matter today; the naming keeps a later cross-domain constraint safe.
`ownTables` makes the build refuse a migration of one module that names
another module's table (checked: a `REFERENCES articles (id)` in the comments
migration fails `putnami build` with "names table "articles", which module
'articles' owns: move the migration to 'articles'").

### How a module's tests get their database

`putnami test --projects <lib>` starts a throwaway PostgreSQL (here the
PostgreSQL 16 installed on the machine; no `PUTNAMI_TEST_PG_URL` was needed).
The library's generate step reads the module its entry point exports, plus the
modules of its workspace dependencies that provide what it `.require()`s, and
writes `infra/requirements.json` (a `default` Postgres) and a migration bundle
under `.gen/`. In the test, `provision()` creates an isolated database for the
suite and applies that bundle, and
`createTestApp({ app: () => application().use(sql()), modules: [articlesModule] })`
starts the module with the modules it requires (`identity`, `profiles`),
followed transitively. The test then resolves the public services from
`testApp.app.context`. No test lists the domains below it, and no domain test
needed a server or a fixture of another domain's tables.

### How the E2E suite was run

```
# PostgreSQL 16 for the production executable
su postgres -c "initdb -D /var/tmp/pg-conduit/data -A trust -U postgres"
su postgres -c "pg_ctl -D /var/tmp/pg-conduit/data -o '-p 5433 -k /var/tmp/pg-conduit' start"
createdb -h 127.0.0.1 -p 5433 conduit

# production build, then the executable from the project folder
putnami build --projects conduit --types --compile
cd apps/conduit && NODE_ENV=production PORT=8080 JWT_SECRET=... \
  DATABASE_URL='postgres://postgres@127.0.0.1:5433/conduit?sslmode=disable' \
  ../../.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64

# the suites, from implementations/putnami-modular
HOST=http://localhost:8080 ../../specs/api/run-api-tests-hurl.sh
NODE_PATH=$PWD/apps/conduit/node_modules PORT=8080 TEST_MODE=ssr \
  API_BASE=http://127.0.0.1:8080/api \
  apps/conduit/node_modules/.bin/playwright test -c playwright.config.ts --trace off
```

`@playwright/test` 1.63.0 (the version of the pre-installed Chromium) is a
development dependency of `conduit`, added with `putnami deps add --dev`.
`playwright.config.ts` extends `specs/e2e/playwright.base.ts` with `testDir`
set to `specs/e2e`; it sits at the workspace root, outside every project, so
the projects' type-check does not follow the suite's imports, and
`NODE_PATH` lets the suite resolve `@playwright/test` (F2). Setting
`E2E_START` to the start command makes Playwright start the server itself.
During development the same suite ran against `putnami serve conduit --port 3000`.

## What the modular structure cost and gave

Cost, compared with one project:

- Decisions one project does not need: what each domain may know of the
  others (ids only), a deletion listener instead of a foreign key, where the
  shared error helper lives.
- Each list query asks `profiles` and `identity` for authors in a second query
  instead of a join; the article list is two queries plus one per domain it
  crosses.
- Five `package.json`, `putnami.json` and `tsconfig.json` files, and 10
  `putnami deps add` calls to declare the graph. Until code imports a declared
  edge, every command prints a warning about it.

Given:

- Each domain was finished and tested on its own, against its own database,
  in about a minute per domain, before the application existed; the
  application's API then passed Hurl on its first run.
- Boundaries hold without discipline: an import of another domain's internals,
  an import of an undeclared project and a migration that names another
  domain's table each fail the build (F6 for the message).
- The project graph is the dependency graph of the domains, and
  `putnami projects deps` and `--impacted` read it.

## What could not be finished

Nothing. One deviation from the templates: the signed-out favorite and follow
buttons are buttons of a `GET /login` form rather than links (F3).

## Frictions

6 in the brief (F1 to F6): 2 tooling, 1 spec, 1 environment, 1 doc, 1 error
message; 1 in the evolution (E1, missing feature). See `FRICTIONS.md`.

## Evolution: article bookmarks

### Timeline (UTC)

| Checkpoint | Time | From the task's start |
|---|---|---|
| Start of the task | 14:33:36 | 0 |
| First file edited (`putnami projects create bookmarks`) | 14:33:46 | +10 s |
| Bookmarks domain tested green (after E1) | 14:34:50 | +1.2 min |
| Hurl bookmarks green (first run, production executable) | 14:35:27 | +1.9 min |
| Bookmarks E2E green (first run) | 14:35:33 | +2 min |
| All suites green again (Hurl 157/157, E2E 92/0/48, `putnami lint,test,build`) | 14:39:09 | +5.6 min |

### Design

A new domain library, `libs/bookmarks`, owns the `bookmarks` table
(`user_id`, `article_id`, `created_at`; no foreign key, articles are ids) and
its migration `20261222000500-bookmarks-…`, which sorts after every other
domain's. Its module `.require()`s `ArticleService` only. `articles` gained one
public method, `summariesOf(ids, viewerId)`, which returns list items in the
order given, so the bookmark list has exactly the shape of `GET /api/articles`
without `bookmarks` reading the articles table. `BookmarkService` subscribes to
`ArticleService.onDeleted`, as comments do, so deleting an article removes its
bookmarks. The article answer is untouched: the bookmark state comes from
`BookmarkService.isBookmarked` in the article page's loader only.

```
$ putnami projects deps bookmarks
bookmarks -> articles, identity
conduit   -> articles, bookmarks, comments, identity, profiles
```

### Files

| Project or folder | Files | Lines added / removed |
|---|---|---|
| `libs/bookmarks` (new): service, table and migration, module, test | 4 hand-written (+ 5 scaffolded: `package.json`, `putnami.json`, `tsconfig.json`, `README.md`, generated `infra/requirements.json`) | 184 hand-written (123 source, 61 test) |
| `libs/articles`: `summariesOf` | 1 | +14 |
| `apps/conduit`: 3 endpoints, `/bookmarks` page and loader, article page, loader and action, navbar, `main.ts` | 10 | +122 / -7 |
| `apps/conduit/package.json`, root `package.json`, `bun.lock`, `putnami.workspace.json` (written by `putnami projects create` and `putnami deps add`) | 4 | +22 / -1 |
| `apps/conduit/schema/http-routes.json` (generated) | 1 | +58 |
| `playwright.evolution.config.ts` | 1 | +8 |

Three projects touched: one new (`bookmarks`), two edited (`articles`,
`conduit`). `identity`, `profiles` and `comments` have no change.

### What the tooling re-ran

Before the commit, `putnami lint,test,build --impacted --dry-run` with no
baseline resolved it to the pull request's target branch,
`origin/work/adoring-thompson-4y8k45`, which has no workspace at all, so every
project was selected (74 jobs, 6 projects). Against the last commit:

```
$ putnami lint,test,build --impacted --baseline HEAD --dry-run
--impacted: diffs against HEAD at 6d5bf25 (from --baseline).
--impacted: FRICTIONS.md, REPORT.md, playwright.evolution.config.ts changed at the workspace root and belong to no project — they select nothing on their own.
--impacted: bun.lock changed: @putnami/typescript finds the share of 2 of the 6 project(s) it watches it for moved, 1 of them read the whole file (bun.lock lists no workspace at libs/bookmarks).
--impacted: package.json changed: @putnami/typescript finds the share of 1 of the 6 project(s) it watches it for moved.
--impacted: putnami.workspace.json changed: @putnami/typescript finds the share of 1 of the 6 project(s) it watches it for moved.

51 jobs · 130 edges · 6 projects (4 selected · 2 dependency builds)
cache: 4 miss · 18 hit · 21 unknown until an upstream task runs · 8 no cache
```

| Project | Why | Tasks (dry run) |
|---|---|---|
| `conduit` | changed | 14: 1 miss, 11 unknown, 2 no cache |
| `articles` | changed | 12: 7 hit, 3 unknown, 2 no cache |
| `bookmarks` | new | 12: 7 hit, 3 unknown, 2 no cache |
| `comments` | depends on `articles` | 9 (test and build, no lint): 3 miss, 4 unknown, 2 no cache |
| `identity`, `profiles` | dependency builds only | 2 each, all hit |

The selection is the right one: the changed projects, the project that depends
on a changed one, and nothing of the untouched domains beyond their generate
step. The root `bun.lock`, `package.json` and `putnami.workspace.json`, which
`putnami projects create` and `putnami deps add` rewrote, no longer select
every project: the extension compares each project's share of them.

The real run, `putnami lint,test,build --impacted --baseline HEAD
--enforce-coverage`: 47 tasks, 32 run and 15 served by the cache (articles 6,
bookmarks 6, conduit 1, identity 1, profiles 1), 4.8 s; tests articles 2,
bookmarks 1, comments 1, conduit 3, all green. The full
`putnami lint,test,build` afterwards: 28 run, 37 cached, 4.1 s.

### Existing tests

None broke. The existing article, comment and app tests passed unchanged; the
bookmarks domain test is new (1 test, 100% coverage).
