# Report: RealWorld as a Putnami modular monolith (canary)

One Putnami workspace, five domain libraries and one application, built from an
empty folder with the `putnami` CLI on the canary channel, on 2026-12-23.

## Versions

| Piece | Version |
|---|---|
| `putnami` CLI | `0.8.0-20261223100606-584b16fd7` (`putnami upgrade --global --channel canary`) |
| `@putnami/typescript` extension | `0.8.0-20261223100606-584b16fd7` |
| `@putnami/dev` | `0.8.0-20261223083045-8e44a2ade` |
| `@putnami/web`, `@putnami/application`, `@putnami/database`, `@putnami/runtime` | `0.8.0-20261223100606-584b16fd7` |
| Templates | `typescript-web-database` `0.8.0-20261223100606-584b16fd7`, `typescript-library` `0.8.0-20261223083045-8e44a2ade` |
| Bun | `1.4.5` (pinned by the workspace) |
| `@playwright/test` | `1.63.0` (the version of the preinstalled browser) |

`putnami upgrade --channel canary` in the workspace, right after `init`, found
everything up to date.

## Results

| Check | Result |
|---|---|
| Hurl, unmodified (8.0.0) | 13 / 13 files, 157 / 157 requests, against `putnami serve` and against the production executable |
| E2E, `ssr` mode, unmodified | 92 passed, 0 failed, 48 skipped (skipped by the suite itself in `ssr` mode) |
| Lint (`putnami lint`) | pass, import boundaries included |
| Type-check (`putnami build`) | pass |
| Tests (`putnami test`) | 18 tests in 6 projects, all pass (kernel 3, identity 3, profiles 2, articles 3, comments 2, conduit 5) |
| Production build | `putnami build --projects conduit --types --compile` writes a 118 MB executable; started from `apps/conduit` with `DATABASE_URL` and `PORT`, it applies the migrations and passes the Hurl suite |
| Closing check | `putnami lint,test,build --impacted --enforce-coverage`: 45 succeeded, 22 cached |

## Timeline (UTC)

| Checkpoint | Time | From start |
|---|---|---|
| Start | 11:29:43 | 0 |
| Workspace initialized (`putnami init`) | 11:30 | +1 min |
| First source file written (`libs/kernel/src/errors.ts`) | 11:33 | +3 min |
| First page served (`putnami serve conduit`) | 11:40 | +10 min |
| First Hurl file green (11 of 13 on the first run) | 11:40 | +10 min |
| Hurl fully green | 11:41 | +11 min |
| E2E first run (79 passed, 13 failed) | 11:47 | +17 min |
| E2E fully green | 11:56 | +27 min |
| Production executable passes Hurl | 11:58 | +28 min |
| End of the brief (this report) | 12:00 | +30 min |

## Learning: what I read before the first source file

| Source | Size |
|---|---|
| `putnami init` output (layout, next steps, docs to read) | 2 KB |
| Workspace `AGENTS.md` and `apps/conduit/AGENTS.md` | 3 KB + 3 KB |
| `putnami context pack --task web-app --project conduit` (`build-a-web-app.md`) | 15.5 KB |
| `@putnami/application` `AI.md` | 13 KB |
| `@putnami/application` `doc/plugins.md` (module composition, a seed plugin) | 16 KB |
| `@putnami/runtime` `doc/dependency-injection.md` (first part) and `AI.md` (part) | 10 KB |
| `@putnami/database` `AI.md` (first part) and `doc/migrations.md` (ordering) | 12 KB |
| `@putnami/database` `doc/test-database.md` and the `putnami-test-with-database` skill | 12 KB |
| `@putnami/application` `doc/authentication.md` and parts of `doc/security.md` | 17 KB |
| `@putnami/web` `AI.md`, parts of `data-loading.md`, `forms-and-actions.md`, `document-management.md`, `api-reference.md` | 20 KB |
| Commands: `putnami init --help`, `projects --help`, `projects create --help`, `deps add --help`, `validate --help`, `test --help` | small |

Then the RealWorld side: `BRIEF.md`, `SELECTORS.md`, the E2E helpers and specs,
the frontend templates, the error Hurl files. Nothing from putnami.dev was
needed: the installed packages answered every question.

## Code

Hand-written lines (`wc -l` of each folder's `.ts`/`.tsx` files; vendored
`public/styles.css` and `public/default-avatar.svg`, generated `.gen/`,
`schema/` and `infra/` excluded):

| Area | Lines |
|---|---|
| Domains: `kernel` 49, `identity` 258, `profiles` 120, `articles` 353, `comments` 128 | 908 |
| API endpoints (`apps/conduit/src/api`) | 170 |
| Frontend: pages, loaders, actions, components, Markdown (`src/app`, `src/components`, `src/lib`) | 1,213 |
| Server helpers of the pages (`src/server`) | 205 |
| Composition and seed (`main.ts`, `seed.ts`, `serve.ts`) | 117 |
| Tests: domains 294, application 78 | 372 |
| Config (`playwright.config.ts`, `public/conduit-debug.js`) | 36 |
| Total | ~3,020 |

```bash
for d in libs/*; do cat $d/src/*.ts | wc -l; cat $d/test/*.ts | wc -l; done
find apps/conduit/src/app apps/conduit/src/components apps/conduit/src/lib -name '*.ts*' | xargs cat | wc -l
```

## Architecture

```
conduit ──> comments ──> articles ──> profiles ──> identity ──> kernel
   └──────> every domain; every domain ──> kernel
```

`putnami projects deps <p>` gives, per project (direct dependencies):

| Project | Depends on |
|---|---|
| `conduit` | articles, comments, identity, kernel, profiles |
| `comments` | articles, profiles, kernel (identity in its tests only) |
| `articles` | profiles, kernel (identity in its tests only) |
| `profiles` | identity, kernel |
| `identity` | kernel |
| `kernel` | none |

- `kernel` is a small shared library without tables: the domain errors
  (`DomainError`, carrying the RealWorld error body and its HTTP status) and the
  page request. Domains throw them; the application maps them to HTTP in the
  `onError` of `http()`, so no domain depends on the HTTP layer.
- `identity` owns `users`: registration, login, password hashing (Bun bcrypt), the
  JWT, the `authenticate()` strategy that reads `Authorization: Token` and the
  session cookie. Public: `IdentityService`.
- `profiles` owns `follows`. Public: `ProfileService`, which reads users only
  through `IdentityService`.
- `articles` owns `articles`, `article_tags`, `favorites` (tags and favorites have
  no life of their own outside an article, so they are not domains). Public:
  `ArticleService`, which reads authors through `ProfileService`.
- `comments` owns `comments`. Public: `CommentService`.
- `conduit` composes the five modules, serves `/api` (file-based endpoints) and the
  pages (`@putnami/web`), the seed, the static theme. Endpoints and page loaders and
  actions inject the same public services; no page calls the API over HTTP.

Each domain is a `module()` exported from its library's `index.ts`: its migrations,
`ownTables(...)`, its repositories registered `visibility: 'private'`, its service
public, and `.require(...)` for the services of other domains it uses. No foreign
key crosses a domain: a deleted article tells the other domains through
`ArticleService.onDelete(listener)`, which `CommentService` registers in its
constructor.

### How the modules' migrations are ordered

Each domain's migrations are an inline source with its own namespace
(`identity`, `profiles`, `articles`, `comments`). The migrations of a datasource
apply in byte order of their basename, whatever their namespace, so the basenames
carry the order of the domains: `20260101000100-create-users`,
`…000200-create-follows`, `…000300-create-articles`, `…000400-create-comments`. As
no foreign key crosses a domain, the order matters only within one, but it would
hold for a cross-domain key too. `sql({ autoApply: true })` applies them at start;
the build of each library and of the application emits the bundle that tests apply.

### How a module's tests get their database

Each library exports its module built at module level. Its build reads that module,
emits `infra/requirements.json` (Postgres `default`) and the migration bundle under
`.gen/migration-bundle/`, which also holds the migrations of the workspace
dependencies whose modules provide what this module `.require()`s. `putnami test`
then starts a throwaway Postgres (the binaries installed on the machine) and hands
each suite its binding; `provision()` in `beforeAll` creates an isolated database
for the suite and applies the bundle. The suite starts the module with
`createTestApp({ app: () => application().use(sql()), modules: [articlesModule] })`:
`modules` adds the modules of the workspace dependencies that provide what it
requires (profiles, then identity), and the test reads services with
`testApp.app.context.get(ArticleService)`.

### How I ran the E2E suite

`apps/conduit/playwright.config.ts` extends `specs/e2e/playwright.base.ts` with
`testDir: '../../../../specs/e2e'`, a `list` reporter, `baseURL` from `BASE_URL`,
and sets `TEST_MODE=ssr` and `API_BASE=<BASE_URL>/api` when unset.
`@playwright/test` is a dev dependency of `conduit` at the preinstalled browser's
version (1.63.0); the spec files outside the workspace resolve it through the run.
`putnami test --projects conduit --e2e` builds, runs the unit tests, serves the app
on a free port and a fresh database, and runs the suite: 2.4 minutes.
`playwright.config.ts` is excluded from the project's `tsconfig.json`, as the
type-check's message advised (it imports the base file, which the type-check
would otherwise follow out of the workspace).

### Boundaries: what the workspace enforces

- Importing another project's internals fails `putnami lint` (`lint~imports`):
  `import { ArticlesTable } from 'articles/src/articles.table'` answers
  "imports ./src/articles.table, which articles does not export".
- Importing a project that is not a declared dependency fails it too (it caught
  my `articles` tests importing `identity` before I declared it as a dev
  dependency).
- `ownTables()` catches a migration of one module naming another module's table at
  the application's build: "Migration "sneaky/…" of module 'comments' names table
  "articles", which module 'articles' owns: move the migration to 'articles'". The
  library's own build (`putnami build --projects comments`) let the same migration
  through, as its bundle carries the other modules' migrations without the check.
- Private repositories cannot be injected from another module.
- Not enforced: a raw SQL query in one domain that reads another domain's table
  (`ownTables` reads migrations and repositories, not SQL strings). I kept every
  raw query inside the domain that owns its tables.

## What the modular structure cost and gave

Cost, as I saw it: about 400 more lines than one project would need (five
`index.ts` modules, the kernel, the deletion listener instead of a foreign key,
the profile summaries passed between domains instead of SQL joins across tables),
and the article list makes more queries (authors are read through
`ProfileService.profilesOf` rather than joined). Creating the projects and their
dependency edges was six `putnami projects create` and a dozen `putnami deps add`,
under a minute. None of the frictions of this run came from the modular structure.

What it gave: each domain is tested alone, on its own database, in about 0.4
seconds; the lint stops an import that crosses a boundary, and the build stops a
migration that touches another domain's table; the graph is explicit
(`putnami projects deps`), and `--impacted` found its baseline on this branch.

## What I could not finish

Nothing of the brief. Known limits: the Markdown renderer is a small hand-written
one (escape first, then a subset of Markdown) rather than a full CommonMark
library; `window.__conduit_debug__.getToken()` answers `null`, as the token lives
in an httpOnly cookie.

## Evolution: article bookmarks

### Timeline (UTC)

| Checkpoint | Time | From the task's start |
|---|---|---|
| Start of the task (read `EVOLUTION.md` and its oracle) | 11:59:48 | 0 |
| First file edited (`putnami projects create bookmarks`) | 11:59:59 | +0.2 min |
| Bookmarks domain tests green (first run) | 12:00:40 | +1 min |
| Hurl `bookmarks.hurl` green (first run) | 12:01:01 | +1.2 min |
| Bookmarks E2E green (first run, 2/2) | 12:01:35 | +1.8 min |
| All suites green again (brief E2E 92/0/48, Hurl 157/157 and bookmarks 22/22 against the production executable, lint, tests, build) | 12:04:48 | +5 min |

### The change

A new domain library, `bookmarks`, that owns the `bookmarks` table and reaches
articles only through `ArticleService`'s existing public methods: `idOf(slug)`
(404 for an unknown slug), `summaries(ids, viewerId)` (the list item shape, in the
order given) and `onDelete(listener)` (deleting an article removes its bookmarks,
as it already removed its comments). No existing domain changed: `articles`,
`comments`, `profiles`, `identity` and `kernel` are untouched. Its migration's
basename, `20260101000500-create-bookmarks`, sorts after the others.

Files, with lines added / removed (`git diff --numstat`):

| Project or folder | File | + / − |
|---|---|---|
| `libs/bookmarks` (new) | `src/bookmarks.table.ts` | 39 |
| | `src/bookmark.service.ts` | 58 |
| | `src/index.ts` | 16 |
| | `test/bookmarks.test.ts` | 65 |
| | `package.json`, `putnami.json`, `tsconfig.json`, `README.md` (from the template and `putnami deps add`) | 49 |
| | `infra/requirements.json` (generated) | 11 |
| `apps/conduit/src/api` | `articles/[slug]/bookmark/route.ts`, `user/bookmarks/get.ts` | 29 |
| `apps/conduit/src/app` | `bookmarks/page.tsx`, `loader.ts`, `action.ts` | 41 |
| | `article/[slug]/page.tsx`, `loader.ts`, `action.ts` | +41 / −7 |
| | `layout.tsx` (the navbar link) | 4 |
| `apps/conduit` | `src/main.ts` (`.use(bookmarksModule)`), `package.json` | 3 |
| | `playwright.config.ts`, `playwright.brief.config.ts`, `playwright.evolution.config.ts`, `tsconfig.json` (E1) | +35 / −17 |
| | `schema/http-routes.json` (generated) | 59 |
| Workspace root | `package.json`, `putnami.workspace.json`, `bun.lock` (from `putnami projects create` and `putnami deps add`) | +19 / −1 |

Hand-written: about 300 lines, 178 of them in the new domain (65 of tests). Two
projects touched (`bookmarks`, new, and `conduit`), none of the existing domains.

### What the tooling re-ran

`putnami lint,test,build --impacted --dry-run` before the commit, without a
baseline, resolved it to `origin/work/adoring-thompson-4y8k45`, the branch this one
forked from, where the workspace does not exist yet: it selected all 7 projects,
84 jobs. Against the end of the brief, `--baseline HEAD`:

```
--impacted: diffs against HEAD at be6cf0a (from --baseline).
--impacted: FRICTIONS.md changed at the workspace root and belong to no project — they select nothing on their own.
--impacted: bun.lock changed: @putnami/typescript finds the share of 2 of the 7 project(s) it watches it for moved, 1 of them read the whole file (bun.lock lists no workspace at libs/bookmarks).
--impacted: package.json changed: @putnami/typescript finds the share of 1 of the 7 project(s) it watches it for moved.
--impacted: putnami.workspace.json changed: @putnami/typescript finds the share of 1 of the 7 project(s) it watches it for moved.
36 jobs · 106 edges · 7 projects (2 selected · 5 dependency builds)
cache: 2 miss · 10 hit · 20 unknown until an upstream task runs · 4 no cache
by command: build 13, lint 6, test 17
```

The real run, `putnami lint,test,build --impacted --baseline HEAD --enforce-coverage`:
22 tasks ran (lint, tests and build of `bookmarks` and `conduit`), 12 were served
from the cache (the generate steps of the five untouched domains, which the two
selected projects build on, and `bookmarks lint~imports`). No test of an untouched
domain re-ran. The root files a new project rewrites (`package.json`, `bun.lock`,
`putnami.workspace.json`) no longer select every project: the extension reads which
projects' share of each file moved.

The E2E suites are outside the task graph's cache (`--e2e` is never cached): the
brief's suite ran again in 2.4 minutes, the bookmarks suite in 4.5 seconds.

### Tests that broke

None. Every existing test, Hurl request and E2E test passed on the first run after
the change.

## Compared with earlier runs

The five earlier modular runs, read with `git show` once this run's brief and
evolution were done: `implementations/putnami-modular/FRICTIONS.md` and `REPORT.md`
on `work/adoring-thompson-4y8k45-putnami-modular` (0.7.1, 12-17) and its
`-canary` (0.7.2 canary, 12-18), `-canary-2` (12-19), `-canary-3` (12-21) and
`-canary-4` (12-22) siblings. Same brief, addendum, evolution and oracles; this
run (12-23) used `0.8.0-20261223100606-584b16fd7`. All six runs chose the same cut
(identity, profiles, articles, comments, a shared kernel in most, and a
`bookmarks` domain for the evolution).

### Frictions: gone, still there, new

The last run's frictions (canary 12-22, its numbering):

| Canary-4 friction | This run |
|---|---|
| F1 `putnami upgrade --channel canary` exits 2 after a successful run | **Gone**: exit 0 |
| F2 `@playwright/test` cannot be resolved by the shared suite from a workspace project | **Gone**: `putnami test --e2e` sets `NODE_PATH`; the config lives in `apps/conduit` and the suite in `specs/e2e` resolves the project's `@playwright/test` |
| F3 a signed-out link to `/login` broke the suite's strict `a[href="/login"]` | **Still there** (F4 here, a spec friction): a different link, the same locator |
| F4 the default page CSP blocks the theme's CDN stylesheets | **Gone for me**: the task pack (`build-a-web-app.md`, "Allow a stylesheet, a font, an image or a script from elsewhere") gives the whole policy, which I set before the first page |
| F5 an enhanced `<Form>` keeps its textarea after redirecting to the same page | **Gone**: "should clear comment form after posting" passed on the first run; `forms-and-actions.md` documents the reset |
| F6 a refused deep import names the wrong cause | **Gone**: "imports ./src/articles.table, which articles does not export; import what its package.json exports declare" |
| E1 `createTestApp({ modules })` resolves a dependency's dependencies from the library under test | **Gone**: `bookmarks`' test got `ProfileService` (required by `articles`, not a dependency of `bookmarks`) through the chain |

Earlier frictions that came back or stayed:

| Earlier friction | This run |
|---|---|
| `redirect()` throws (12-18 F7) | **Back** (F2 here): a redirect built before a `switch` cancelled 13 E2E tests' worth of actions, silently |
| `declared_edge` warning on every command (12-18 F4, 12-21 F1) | **Still there, not logged** (no turn lost): one warning per command until the imports existed |
| The test type-check reads `playwright.config.ts` (12-18 F10, 12-21 F5) | **Still there, not logged**: met once, and the failure now names the fix (add the file to the project's `tsconfig.json` `exclude`), one turn |
| `--impacted` without a baseline on a work branch (12-17 F17, 12-18 E2, 12-19 E1, 12-21 E1) | **Still there**: it compares with the branch this one forked from, says so, and selects all 7 projects; `--baseline HEAD` is right |
| The dry run cannot say what the cache will serve (12-18 E3, 12-21 E1) | **Improved**: 12 of 36 jobs predicted (10 hit, 2 miss), 20 unknown, 4 no cache |
| Root files rewritten by a new project re-key every project (12-17 evolution) | **Gone**: `bun.lock`, `package.json` and `putnami.workspace.json` select only the projects whose share moved |
| Boundaries hold for imports, not for tables (12-21 F6) | **Gone at the application's build**, as in 12-22; the library's own build lets a migration on another module's table through (checked; not a friction entry, no turn lost) |
| `putnami serve` restarts on files Playwright writes (12-17 E3, 12-21 F4) | **Not met**: `--e2e` writes under `.putnami/out/e2e/` |
| The compiled executable is not self-contained (12-18 F9) | **Still the design, now said**: the build prints "Start it from apps/conduit, its project root, where it finds its public files"; no turn lost |

New in this run: F1 (raw SQL rows are camelCased while the row type parameter
accepts snake_case keys), F3 (the lint's a11y rules against the contract's
clickable `<i>`; the lint was right) and E1 (`--e2e` cannot run a second Playwright
config). No friction of this run is in dependency injection or module composition,
for the second run in a row.

| Count | 0.7.1 | Canary 12-18 | Canary 12-19 | Canary 12-21 | Canary 12-22 | Canary 12-23 (this run) |
|---|---|---|---|---|---|---|
| Friction entries, brief | 15 (+2 withdrawn) | 12 | 6 | 6 | 6 | 4 (1 of them `spec`) |
| Friction entries, evolution | 2 (+1 withdrawn) | 3 | 1 | 2 | 1 | 1 |
| Turns lost, as logged (brief) | ~39 | ~25 | ~8 | ~9 | ~9 | ~12 |
| Minutes lost, as logged (brief) | ~61 | ~34 | ~19 | ~18 | ~15 | ~13 |
| Frictions in DI and module composition | 4, ~17 min | 0 | 2, ~7 min | 2, ~3 min; +1 in the evolution | 0; +1 in the evolution | 0; 0 in the evolution |

### Cost and timeline

Turns are my estimates; the session records are authoritative.

| | 0.7.1 | Canary 12-18 | Canary 12-19 | Canary 12-21 | Canary 12-22 | Canary 12-23 (this run) |
|---|---|---|---|---|---|---|
| Wall time, brief (start to report) | 32 min | 31 min | 30 min | 37 min | 28 min | **30 min** (11:29:43 to 12:00) |
| First source file | +2 min | +4 min | +4 min | +5 min | +3 min | +3 min |
| First request / page served | +9 min | +10 min | +8 min | +10 min | +9 min | +10 min (home page and the API, same minute) |
| Hurl fully green | +10 min, first run | +10 min, first run | +9 min, first run | +11 min, first run | +10 min, first run | +11 min, second run (11/13 on the first, F1) |
| First full E2E run | not recorded | +18 min, 16 failed | +16 min, 3 failed | +14 min, aborted | +15 min, 30 failed | +17 min, 13 failed (F2) |
| E2E fully green | +29 min (executable) | +26.5 min (executable) | +21.5 min (executable) | +35 min (executable) | +26 min (executable) | +27 min (`putnami test --e2e`, the app served by Bun); executable checked with Hurl at +28 min |
| Turns, brief | 255 with the evolution (session records) | ~160 | ~125 | ~105 | ~95 | ~120 |
| Wall time, evolution | ~10 min | 5.3 min | 4.4 min | 5.4 min | 5.6 min | **5.0 min** (11:59:48 to 12:04:48) |
| Turns, evolution | in the 255 | ~20 | ~15 | ~17 | ~20 | ~20 |
| Evolution: bookmarks Hurl / E2E green | +2 / +2 min, first run | +1.6 / +1.8 min, first run | +1.4 / +1.5 min, first run | +1.5 / +1.6 min, first run | +1.9 / +2 min, first run | +1.2 / +1.8 min, first run |
| Evolution: projects touched | 3 (one new) | 2 (one new) | 2 (one new) | 2 (one new) | 3 (one new) | 2 (one new; no existing domain changed) |
| Evolution: files edited or created by hand | not counted | not counted | not counted | 17, plus 4 CLI-written root files | 15, plus a Playwright config and 4 CLI-written root files | 14 (4 in `bookmarks`, 10 in `conduit`), plus 3 Playwright configs and `tsconfig.json` (E1), and 4 CLI-written files |
| Evolution: hand-written lines | ~450 added, 12 removed | ~364 added, 7 removed | ~365 added, 11 removed | ~316 added, 7 removed | ~328 added, 7 removed | ~330 added, 24 removed (113 domain, 65 domain test, 117 application, 35 config; 17 of the removed lines are the config split of E1) |
| Evolution: what `--impacted` re-ran | missed `articles` and `comments`; `--all` re-ran 65, 7 cached | `--baseline HEAD`: 2 selected, 28 ran, 5 cached | 2 selected, 24 ran, 7 cached | 2 selected, 23 ran, 8 cached | 4 selected + 2 dependency builds; 32 ran, 15 cached | `--baseline HEAD`: 2 selected (`conduit`, `bookmarks`) + 5 dependency builds; 22 ran, 12 cached; no untouched domain's tests re-ran |
| Hand-written lines, brief (non-blank) | ~3,390 (402 of tests) | ~3,140 (402 of tests) | ~3,300 (513 of tests) | ~2,790 (362 of tests) | ~2,670 (300 of tests) | ~2,770 (327 of tests) |

### Tests

| Project | 0.7.1 (brief → evolution) | Canary 12-18 | Canary 12-19 | Canary 12-21 | Canary 12-22 | Canary 12-23 (this run) |
|---|---|---|---|---|---|---|
| kernel | 2 | 2 | – | – | – | 3 |
| identity | 3 | 4 | 5 | 4 | 3 | 3 |
| profiles | 2 | 2 | 4 | 3 | 2 | 2 |
| articles | 3 → 4 | 5 | 6 | 5 | 2 | 3 |
| comments | 2 | 3 | 4 | 3 | 1 | 2 |
| bookmarks | – → 2 | – → 2 | – → 4 | – → 3 | – → 1 | – → 2 |
| conduit | 6 | 9 → 10 | 8 | 6 | 3 | 5 |
| Total | 18 → 21 | 25 → 28 | 27 → 31 | 21 → 24 | 11 → 12 | 18 → 20 |
| Hurl | 157 / 157; bookmarks 22 / 22 | same | same | same | same | same, also against the executable |
| E2E `ssr` | 92 / 0 / 48; bookmarks 2 / 2 | same | same | same | same | same |

### Reading

- The module story held from the first line: five libraries that `.require()`
  each other's public services as siblings, private repositories, `ownTables`, a
  test database per library that holds the tables of the domains it requires, and
  `createTestApp({ modules })` that assembles the chain. Every domain suite passed
  on its first run, and so did the new `bookmarks` domain in the evolution. Two runs
  in a row now without a single friction in DI or composition.
- The frictions that cost this run time were ordinary application mistakes the
  framework could have caught: a raw query typed with snake_case keys that come
  back camelCase (F1), and a `redirect()` that throws where it reads like a return
  (F2, the second time in six runs). Both were silent: wrong data, no error.
- The oracle's tools now fit the workspace: the shared Playwright suite runs from
  the project with `putnami test --e2e`, on a fresh database, without `NODE_PATH`
  or a root config (the fifth-run-in-a-row F2 is gone), and the CSP no longer
  surprises (the task pack carries the policy). What is left there is a missing
  option, a second Playwright config (E1), and a spec locator that wants a unique
  sign-in link (F4, as in 12-22).
- The evolution was the cheapest so far: 5 minutes, no existing domain touched
  (`ArticleService` already had `idOf`, `summaries` and `onDelete`), and
  `--impacted --baseline HEAD` ran only `bookmarks` and `conduit`, the five other
  domains served from the cache, root files included. Without `--baseline` it still
  compares with the parent branch, where the workspace does not exist.
- The brief cost about the same as the last three canary runs (30 minutes against
  28 to 37). With one run per version, the differences in time and turns are
  anecdotes; the friction list is the robust output.
