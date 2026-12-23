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
