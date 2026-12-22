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
- The page CSP is the default one widened to the theme's icon and font
  stylesheets and to avatars at any HTTPS URL (`react({ securityHeaders })`,
  F4), set after the evolution; every suite ran green again with it.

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

6 in the brief (F1 to F6): 2 tooling, 1 spec, 1 convention, 1 doc, 1 error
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

## Compared with earlier runs

The four earlier modular runs, read with `git show` once this run's brief and
evolution were done: `origin/work/adoring-thompson-4y8k45-putnami-modular`
(CLI and packages 0.7.1, 2026-12-17), `...-putnami-modular-canary` (canary
`0.7.2-20261218…`), `...-putnami-modular-canary-2` (canary
`0.7.2-20261219120029`) and `...-putnami-modular-canary-3` (canary
`0.8.0-20261221123246`). Same brief, addendum, evolution and oracles. All five
runs reached the same results: Hurl 157 / 157, E2E 92 / 0 / 48, bookmarks
Hurl and E2E 2 / 2. This run used canary `0.8.0-20261222135559-f2e743d7c`.
Its cut is that of the 12-19 and 12-21 runs (four domains, the error helper in
`identity`), with the domains under `libs/` exporting module instances.

### Frictions of the earlier runs

0.7.1 run (its numbering):

| 0.7.1 friction | This run |
|---|---|
| F1 `putnami init` creates a nested git repository | **Gone** |
| F2 project graph stale after a series of `deps add` | **Gone**: `projects deps` right after eleven `deps add` |
| F3 a library module exported as a factory gets no test database | **Gone** (this run exported instances; the 12-21 run checked factories) |
| F4 `infra/requirements.json` does not invalidate a cached failure | **Not met**: each library's build wrote its file before its first test |
| F5 a sibling's public provider does not satisfy `require()` | **Gone**: four sibling modules under the application, each `.require()`ing the services of others, with no `composeModules` |
| F6 `exists()` ignores non-key columns, `save()` hides the error | **Not met** |
| F7 a second `.inject()` replaces a preset's | **Not met** (no presets) |
| F8 a root provider cannot depend on a module's public provider | **Not met**; seed and subscriptions are start plugins, as `plugins.md` shows |
| F10 a scoped provider in a module resolves in the root | **Not met** |
| F12 file outside the workspace: ignored option, silent 404 | **Not tried** (theme copied into `public/`) |
| F13 `<Style href>` renders `<style href>` | **Gone** |
| F14 where to widen the page CSP | **Still there** (F4 here): the default policy blocks the theme's CDN; the dev server warns precisely, in its log |
| F15 running the shared Playwright suite | **Still there** (F2 here): `NODE_PATH` and a dev dependency; a config inside a project is type-checked |
| F16 nothing stops a deep import into another domain | **Gone**: the build refuses it (with a misleading message, F6 here) |
| F17 `--impacted` blind in a workspace nested in the repository | **Gone**: `--baseline HEAD` selected the changed projects and their dependent |
| E2 regenerated `http-routes.json` fails the build | **Gone** (a warning) |
| E3 `putnami serve` restarts on Playwright's files | **Not met**: Playwright writes under the workspace root's `.putnami/`, outside the project |

12-18 canary run (its numbering):

| Canary friction | This run |
|---|---|
| F1 the init channel does not reach the package catalog | **Gone**: `init --channel canary` wrote the canary catalog |
| F2 completions warning on `upgrade` | **Gone** |
| F3 `context pack` does not list the `AI.md` paths | **Gone** |
| F4 `declared_edge` warnings until imports exist | **Still there, not logged** (no turn lost): one warning line per command until the code imported each edge; it came back in the evolution for the `--dev` edge of E1 |
| F5 no HS256 signer | **Gone** |
| F6 theme files outside the nested workspace | **Not tried** |
| F7 `redirect()` throws | **Not met** |
| F8 default CSP blocks the icons, seen as "element is not visible" | **Still there** (F4 here), the same symptom |
| F9 the executable's path is not printed | **Gone** |
| F10 the test type-check reads `playwright.config.ts` | **Avoided**: the config sits at the workspace root (F2 here) |
| F11 `lint` rewrites files | **Still there, not logged**: the first `putnami lint` rewrote 22 files (formatting) and then failed on 10 findings, fixed by hand |
| F12 no rule says which project may depend on which | **Partly**: an undeclared import fails the build, a cycle is refused; no rule on allowed edges was tried |
| E1 a repository method named `exists` clashes | **Not met** |
| E2 `--impacted` selects everything without a trunk ref | **Changed**: the baseline now resolves to the branch this one forked from, and says so; there the workspace is new, so every project is selected |
| E3 the dry run cannot say which tasks the cache will serve | **Improved**: 22 of 51 jobs were predicted (18 hit, 4 miss), 21 unknown, 8 no cache |

12-19 canary run (its numbering):

| Canary-2 friction | This run |
|---|---|
| F1 `provideRepository()` cannot make a repository private | **Gone** |
| F2 no exported HS256 verifier | **Gone** |
| F3 `options.generate.assets` refuses a file outside the workspace | **Not tried** |
| F4 no documented way for a plugin to resolve a provider at start | **Gone** |
| F5 the default CSP blocks the theme silently | **Still there** (F4 here) |
| E1 on a feature branch, `--impacted` selects every project | **Still there**, now explained in the output |
| F6 the executable's path is not printed | **Gone** |

12-21 canary run (its numbering):

| Canary-3 friction | This run |
|---|---|
| F1 `declared_edge` warning on every command | **Still there, not logged** (see 12-18 F4) |
| F2 a domain module cannot use a sibling's public provider unless composed | **Gone**: siblings resolve each other's public providers, as `plugins.md` now says |
| F3 a domain's test database lacks the tables of the domains it depends on | **Gone**: each library's bundle holds the migrations of the modules it requires, transitively |
| F4 `putnami serve` restarts on files a test runner writes | **Not met** (Playwright output outside the project) |
| F5 the test task type-checks a config file the tsconfig leaves out | **Avoided** (config at the workspace root, F2 here) |
| F6 boundaries hold for imports, not for tables | **Gone**: `ownTables` refuses a migration that names another module's table (checked); per its docs, another module's repository of it too (not tried) |
| E1 the dry run cannot predict the cache, needs a baseline on a work branch | **Improved** (see 12-18 E3) / **still there** (see 12-18 E2) |
| E2 a domain's tests must name every domain its dependencies require | **Gone in the docs, not yet in practice**: `createTestApp({ modules: [bookmarksModule] })` follows the chain, but resolves a dependency's dependencies from the library under test (E1 here) |

New in this run: F1 (an exit code 2 on a successful `upgrade`), F3 (a spec
ambiguity: the suite's strict `a[href="/login"]`), F5 (an enhanced form keeps
its text after a redirect to the same page), F6 (a misleading message for a
refused deep import) and E1 (module discovery in a domain test). F2 and F4
repeat earlier frictions.

| Count | 0.7.1 | Canary 12-18 | Canary 12-19 | Canary 12-21 | Canary 12-22 (this run) |
|---|---|---|---|---|---|
| Friction entries, brief | 15 (+2 withdrawn) | 12 | 6 | 6 | 6 |
| Friction entries, evolution | 2 (+1 withdrawn) | 3 | 1 | 2 | 1 |
| Turns lost, as logged (brief) | ~39 | ~25 | ~8 | ~9 | ~9 |
| Minutes lost, as logged (brief) | ~61 | ~34 | ~19 | ~18 | ~15 |
| Frictions in DI and module composition | 4, ~17 min | 0 | 2, ~7 min | 2, ~3 min; +1 in the evolution | 0; +1 in the evolution (E1, ~2 min) |

### Cost and timeline

Turns are my estimates; the session records are authoritative.

| | 0.7.1 | Canary 12-18 | Canary 12-19 | Canary 12-21 | Canary 12-22 (this run) |
|---|---|---|---|---|---|
| Wall time, brief (start to report) | 32 min | 31 min | 30 min | 37 min | **28 min** (14:04:56 to 14:33) |
| First source file | +2 min | +4 min | +4 min | +5 min | +3 min |
| First request / page served | +9 min | +10 min | +8 min | +10 min | +9 min (home page and `/api/tags`) |
| Hurl fully green | +10 min, first run | +10 min, first run | +9 min, first run | +11 min, first run | +10 min, first run |
| First full E2E run | not recorded | +18 min, 16 failed | +16 min, 3 failed | +14 min, aborted (watch restarts) | +15 min, 30 failed (dev server) |
| E2E fully green (executable) | +29 min | +26.5 min | +21.5 min | +35 min | +26 min |
| Turns, brief | 255 with the evolution (session records) | ~160 | ~125 | ~105 | ~95 |
| Wall time, evolution | ~10 min | 5.3 min | 4.4 min | 5.4 min | 5.6 min (14:33:36 to 14:39:09) |
| Turns, evolution | in the 255 | ~20 | ~15 | ~17 | ~20 |
| Evolution: bookmarks Hurl / E2E green | +2 / +2 min, first run | +1.6 / +1.8 min, first run | +1.4 / +1.5 min, first run | +1.5 / +1.6 min, first run | +1.9 / +2 min, first run |
| Evolution: projects touched | 3 (one new) | 2 (one new) | 2 (one new) | 2 (one new) | 3 (one new; `articles` gained `summariesOf`) |
| Evolution: files edited or created by hand | not counted | not counted | not counted | 17, plus 4 CLI-written root files | 15 (4 in `bookmarks`, 1 in `articles`, 10 in `conduit`), plus `playwright.evolution.config.ts` and 4 CLI-written root files |
| Evolution: hand-written lines | ~450 added, 12 removed | ~364 added, 7 removed | ~365 added, 11 removed | ~316 added, 7 removed | ~328 added, 7 removed (123 domain, 61 domain test, 14 articles, 122 application, 8 config) |
| Evolution: what `--impacted` re-ran | missed `articles` and `comments`; `--all` re-ran 65, 7 cached | `--baseline HEAD`: 2 selected, 28 ran, 5 cached | 2 selected, 24 ran, 7 cached | 2 selected, 23 ran, 8 cached | `--baseline HEAD`: 4 selected (`conduit`, `articles`, `bookmarks`, and `comments` as a dependent of `articles`) + 2 dependency builds; 32 ran, 15 cached |
| Hand-written lines, brief | ~3,390 (402 of tests) | ~3,140 (402 of tests) | ~3,300 (513 of tests) | ~2,790 (362 of tests) | ~2,670 (300 of tests) |

### Tests

| Project | 0.7.1 (brief → evolution) | Canary 12-18 | Canary 12-19 | Canary 12-21 | Canary 12-22 (this run) |
|---|---|---|---|---|---|
| kernel | 2 | 2 | – | – | – |
| identity | 3 | 4 | 5 | 4 | 3 |
| profiles | 2 | 2 | 4 | 3 | 2 |
| articles | 3 → 4 | 5 | 6 | 5 | 2 |
| comments | 2 | 3 | 4 | 3 | 1 |
| bookmarks | – → 2 | – → 2 | – → 4 | – → 3 | – → 1 |
| conduit | 6 | 9 → 10 | 8 | 6 | 3 |
| Total | 18 → 21 | 25 → 28 | 27 → 31 | 21 → 24 | 11 → 12 |
| Hurl | 157 / 157; bookmarks 22 / 22 | same | same | same | same |
| E2E `ssr` | 92 / 0 / 48; bookmarks 2 / 2 | same | same | same | same |

This run's tests are fewer and longer (one scenario per domain behaviour,
coverage 76 % to 100 % per project), not fewer checks of the oracles.

### Reading

- The module and test story now works as documented on the first try: four
  domain libraries that `.require()` each other's public services as siblings,
  private repositories, `ownTables`, a migration bundle per library that holds
  the tables of the domains it requires, and `createTestApp({ modules })` that
  assembles the chain. Each domain was green in its own tests within a minute
  of being written, before the application existed. Every DI and composition
  friction of the earlier runs is gone; the only one left (E1) is a resolution
  bug in that new `modules` discovery, met only by the first library that
  depends on a domain which itself requires another.
- The boundaries are complete for the first time: imports (package `exports`
  and declared dependencies) and tables (`ownTables`) are both refused by the
  build. The message of a refused deep import still names the wrong cause (F6).
- `--impacted --baseline HEAD` selected the right set, the dependent `comments`
  included, which the 0.7.1 run missed; the dry run predicts part of the
  cache. Without a baseline it still compares with the branch the work forked
  from, where the workspace does not exist.
- What remains sits where the workspace meets the oracle's tools: the shared
  Playwright suite outside the workspace (F2, the fifth run in a row), and the
  default CSP that blocks the template's CDN stylesheets (F4, the fourth run in
  a row; the dev server now names the fix, in a log nobody reads while a suite
  runs in the background).
- This run's brief was the fastest of the five (28 minutes, about 95 turns)
  and the smallest (about 2,670 lines). The evolution cost the same as in the
  last three canary runs, about 5.5 minutes, with one more project touched
  (`articles` gained a method, as in the 0.7.1 run) and nothing broken.
