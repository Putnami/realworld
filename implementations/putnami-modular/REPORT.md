# Report: RealWorld as a Putnami modular monolith (canary)

Built from an empty folder with the `putnami` CLI on the canary channel, as one
Putnami workspace cut into domain libraries and one application project
(`BRIEF.md` and `BRIEF-MODULAR.md`).

## Versions

| Piece | Version |
|---|---|
| `putnami` CLI | `0.7.2-20261218162135-a9356ad1d` (canary) |
| Extensions `@putnami/typescript`, `@putnami/dev` | `0.7.2-20261218162135-a9356ad1d` |
| `@putnami/application`, `@putnami/database`, `@putnami/runtime` | `0.7.2-20261218162135-a9356ad1d` |
| `@putnami/web` | `0.7.2-20261218163138-f82f54a69` |
| Templates `typescript-web-database`, `typescript-library` | `0.7.1` (the canary channel served the 0.7.1 template) |
| Bun (installed by the CLI) | 1.4.5 |
| PostgreSQL | 16 (local server for `serve` and Hurl; `putnami test` starts its own) |

The first install resolved the framework packages to `latest` (0.7.1); a second
`putnami upgrade --channel canary`, once the projects existed, pinned the
catalog to the canary builds above (FRICTIONS F1).

## Results

| Check | Result |
|---|---|
| Hurl (`specs/api/run-api-tests-hurl.sh`, unmodified) | 13 / 13 files, 157 / 157 requests, against the production executable |
| E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`) | 92 passed, 0 failed, 48 skipped (all skipped by the suite itself in `ssr` mode: `error-handling` 31, `user-fetch-errors` 14, one SPA-only test each in `auth`, `articles` and `comments`), 0 flaky, against the production executable |
| `putnami lint` | green, 6 projects |
| `putnami test` | green: kernel 2, identity 4, profiles 2, articles 5, comments 3, conduit 9 tests (25), each on its own isolated database; coverage 73 to 100 % per project, `--enforce-coverage` green |
| `putnami build` (type-check of every project) | green |
| Production build | `putnami build --projects conduit --types --compile` writes one executable, `.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64` (118 MB). It reads the client assets from `.gen/public` of its working directory (F9), so it runs from `apps/conduit/` |

Command lines:

```
putnami lint,test,build --impacted --enforce-coverage
putnami build --projects conduit --types --compile
cd apps/conduit && PORT=3000 DATABASE_URL=postgres://... ../../.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64
HOST=http://localhost:3000 specs/api/run-api-tests-hurl.sh
cd apps/conduit && TEST_MODE=ssr API_BASE=http://localhost:3000/api NODE_PATH=$PWD/node_modules \
  node node_modules/@playwright/test/cli.js test --config playwright.config.ts
```

`@playwright/test` 1.63.0 (the version of the pre-installed browser) is a dev
dependency of `conduit`; `NODE_PATH` lets the spec files in `specs/e2e/`, which
have no `node_modules`, resolve it.

## Timeline (UTC, 2026-12-18)

| Checkpoint | Time | Elapsed |
|---|---|---|
| Start | 16:36:55 | 0:00 |
| Workspace initialised (`putnami init`) | 16:37:10 | 0:15 |
| First source file written (`domains/kernel`) | 16:41 | 4 min |
| First domain tests green (identity) | 16:42:40 | 6 min |
| First request served (`GET /api/tags`) | 16:46:34 | 10 min |
| First Hurl file green, Hurl fully green (first run, 13/13) | 16:46:38 | 10 min |
| First page served (home, SSR) | 16:49 | 12 min |
| E2E first full run: 76 passed, 16 failed | 16:55 | 18 min |
| E2E fully green, against the production executable | 17:03:23 | 26 min |
| Lint, tests, build green; report | 17:07 | 30 min |

## Learning: what I read before the first source file

| Source | Size |
|---|---|
| `experiments/next-vs-putnami/README.md`, `BRIEF.md`, `BRIEF-MODULAR.md`, `evolution/EVOLUTION.md` | ~12 KB |
| `putnami init --help`, `projects create --help`, `deps add --help`, `serve --help` | ~6 KB |
| Workspace `AGENTS.md` (written by init), `apps/conduit/AGENTS.md` (template) | ~4.5 KB |
| `putnami context pack --project conduit` | 1.5 KB |
| `@putnami/web` `AI.md` (first half) and `doc/build-a-web-app.md` | ~6 KB + 14 KB |
| `@putnami/application` `AI.md`, `doc/authentication.md`, `doc/security.md` (access control), `doc/plugins.md` (modules), `doc/static-files.md`, `doc/testing.md` (parts), `doc/endpoint-builder.md` (error handling) | ~13 + 8 + 4 + 6 + 5 + 6 + 4 KB |
| `@putnami/runtime` `AI.md`, `doc/dependency-injection.md` (holders and modules) | ~7 + 4 KB |
| `@putnami/database` `AI.md`, `doc/test-database.md` (start), `doc/advanced-queries.md` (raw SQL) | ~11 + 5 + 3 KB |
| `@putnami/web` `doc/data-loading.md`, `rendering-modes.md`, `client-side-features.md`, `file-based-routing.md` (greps) | ~6 KB |
| The spec: `SELECTORS.md`, frontend `templates.md`, `routing.md`, `styles.md`, the E2E specs and helpers, the Hurl files (condensed with grep) | ~25 KB templates/selectors, ~3,000 lines of E2E read, Hurl assertions condensed |

About 110 KB of framework material, read selectively (greps and sections), out
of the ~940 KB the four `@putnami/*` packages ship under `AI.md` and `doc/`.
No skill was installed by the workspace (`Agent skills: none installed`).

## Code

Hand-written lines, blank lines excluded (`grep -v '^\s*$' | wc -l` over the
listed files); generated files (`.gen/`, `schema/http-routes.json`,
`bun.lock`, `putnami.lock.json`) and the vendored `public/styles.css` and
`public/default-avatar.svg` excluded.

| Area | Lines | Where |
|---|---|---|
| Domain services and repositories | 835 | `domains/*/src`, without tables |
| Database: tables and migrations | 155 | `domains/*/src/*.table.ts` |
| API | 177 | `apps/conduit/src/api` (19 endpoint files) |
| Application composition, auth, error mapping, page helpers, seed | 354 | `apps/conduit/src/main.ts`, `serve.ts`, `server/` |
| Frontend | 1,178 | `apps/conduit/src/app` (678), `components` (438), `lib` (43), `public/conduit-debug.js` (19) |
| Tests | 402 | domain tests (290), app tests (112) |
| Config | ~40 | `playwright.config.ts`, tsconfig `paths`, `biome.json` `includes`, package `exports` |
| Total | ~3,140 | |

## Architecture

```
conduit (application) ──> identity, profiles, articles, comments, kernel
comments ──> articles, profiles, identity*, kernel
articles ──> profiles, identity*, kernel
profiles ──> identity, kernel
identity ──> kernel
bookmarks ──> articles, profiles*, identity*, kernel   (added by the evolution; conduit depends on it too)
(* used by the tests only: they compose the real upstream modules)
```

`putnami projects deps <p>` prints each row; `putnami projects deps articles
--dependents --transitive` gives `comments` and `conduit`, which is what
`--impacted` follows.

- **identity** owns `users`: registration, login, password hashing
  (`Bun.password`), HS256 tokens (`TokenService`), profile fields. Public:
  `IdentityService`, `TokenService`. Private: `UsersRepository`.
- **profiles** owns `follows`. Public: `ProfileService` (profile views,
  follow, `byUserIds`, `followedUserIds`). Requires `IdentityService`.
- **articles** owns `articles`, `article_tags`, `favorites`. Public:
  `ArticleService` (CRUD, list, feed, favorites, tags, `resolve(slug)`,
  `onArticleDeleted(listener)`). Requires `ProfileService`.
- **comments** owns `comments`. Public: `CommentService`. Requires
  `ArticleService` and `ProfileService`; it subscribes to
  `onArticleDeleted` so an article's comments go with it, in the same
  transaction, without a foreign key into another domain's table.
- **kernel** is a dependency-free library: `DomainError` (validation,
  unauthorized, forbidden, not-found, conflict; field and message) and paging.
  Every domain throws it; the application maps it once to the RealWorld error
  body (`http({ onError })`) and the pages turn it into form messages.
- **conduit** composes the four modules with `composeModules([...])`, so
  each module's `require()` is met by another module's public provider, and
  mounts `sql({ autoApply: true })`, `api({ prefix: '/api' })`, `react()`,
  `staticFiles()` and the demo seed. Endpoints, page loaders and actions all
  `.inject()` the same public services: no page calls the API over HTTP and
  each rule lives in one domain service. Authentication is
  `authenticate({ anyOf: [hmacJwtStrategy({ scheme: 'Token' }), cookie strategy] })`:
  the API reads `Authorization: Token`, the pages the same JWT from an
  httpOnly cookie.
- Each domain's migrations are a plugin used by its module
  (`module('articles').use(articlesMigrations)`): `sql({ autoApply: true })`
  finds them through the module tree, so the application and every domain test
  apply exactly the migrations of the modules they compose.
- Each domain's tests start an application with `sql({ autoApply: true })`
  and the modules it needs, on the isolated database `provision()` gives them
  under `putnami test`.

Why this cut: the four domains of the brief match the four aggregates of the
API, and their dependencies are a line (identity → profiles → articles →
comments). Tags and favorites stay inside articles: neither has a life of its
own, and favorites are counted in every article query. `kernel` exists so that
error kinds and paging are shared without making every domain depend on
identity.

Boundaries, as enforced: an import of an undeclared project does not resolve
(isolated installs), a deep import (`comments/src/comments.repository`) does
not type-check (each domain's `package.json` exports only `./src/index.ts`),
and repositories are `visibility: 'private'` in their module. What the
workspace does not offer, a rule on which project may depend on which, is
F12.

## Modular structure: cost and gain

Cost, as I saw it:

- Six manifests and the inter-project edges: 25 `putnami deps add` calls (one
  module and one project per call), and a page of `declared_edge` warnings on
  every command until the imports existed (F4).
- Cross-domain reads go through services: an article list costs one query for
  the articles, one for the authors (identity), one for the follows
  (profiles) and one for the favorites, where one project could join four
  tables. Deleting an article goes through a listener instead of a foreign
  key.
- Tests per domain need a composed mini-application (`createTestApp` with the
  upstream modules), about ten lines each.
- Roughly 5 minutes of the 30 went to the modular plumbing itself.

Gain:

- Each domain was written and tested alone, in order, and its tests passed
  before the next one started; the API went green on its first Hurl run
  because each service was already tested.
- `--impacted` follows real edges: a change to `comments` rebuilds and retests
  `comments` and `conduit` only; a change to `identity` everything.
- The DI container checks the composition at start: a missing `require()`
  fails the start with the token's name, and private repositories cannot be
  injected outside their module.

## Not finished

Nothing in the brief. `window.__conduit_debug__` is exposed (from
`public/conduit-debug.js`), with `getToken()` returning `null` because the
token stays in its httpOnly cookie; the suite only reads it in `spa` mode.

## Evolution: article bookmarks

Done: `evolution/bookmarks.hurl` passes (22 requests), `evolution/bookmarks.spec.ts`
passes (2 tests, `apps/conduit/playwright.evolution.config.ts`), and the full
Hurl (13/13), E2E (92 passed, 48 skipped, 0 failed), lint, tests and build
pass again, against the recompiled production executable.

### Timeline (UTC)

| Checkpoint | Time | Elapsed |
|---|---|---|
| Start of the task | 17:08:12 | 0:00 |
| First file edited (`putnami projects create bookmarks`, then its sources) | 17:08:25 | 0:13 |
| Domain tests green (`bookmarks`) | 17:09:05 | 0:53 |
| Hurl bookmarks green | 17:09:50 | 1:38 |
| Bookmarks E2E green | 17:10:00 | 1:48 |
| `putnami lint,test,build --impacted` green | 17:10:31 | 2:19 |
| All suites green again (Hurl, E2E, bookmarks) | 17:13:31 | 5:19 |

### Where the change went

A new domain project, `bookmarks`, owns the `bookmarks` table, its migration,
a private repository and the public `BookmarkService`. It requires
`ArticleService` (to resolve a slug, to present the list through
`articles.byIds`, and `onArticleDeleted` to drop the bookmarks of a deleted
article). No other domain changed: the article object and every existing
service stay as they were.

| Project / folder | File | Lines (+/-) |
|---|---|---|
| `domains/bookmarks` (new) | `src/bookmarks.table.ts` | +34 |
| | `src/bookmarks.repository.ts` | +41 |
| | `src/bookmark.service.ts` | +41 |
| | `src/module.ts`, `src/index.ts` | +15 |
| | `test/bookmarks.test.ts` | +69 |
| | `package.json`, `putnami.json`, `tsconfig.json`, `README.md`, `infra/requirements.json` (template, plus `exports`) | +55 |
| `apps/conduit` API | `src/api/articles/[slug]/bookmark/post.ts`, `delete.ts`, `src/api/user/bookmarks/get.ts` | +32 |
| `apps/conduit` pages | `src/app/bookmarks/page.tsx`, `loader.ts`, `action.ts` | +57 |
| | `src/app/article/[slug]/page.tsx`, `loader.ts`, `action.ts` (button, state, intents) | +39 -7 |
| | `src/app/layout.tsx` (navbar link) | +4 |
| `apps/conduit` composition | `src/main.ts` (`bookmarksModule()`), `package.json` (dependency) | +5 -1 |
| `apps/conduit` tests | `test/app.test.ts`, `playwright.evolution.config.ts` | +27 |
| Workspace | `putnami.workspace.json`, `package.json` (written by `projects create`), `bun.lock` | generated |

Hand-written: about 131 lines of domain code, 69 of domain test, 137 in the
application (API, pages, composition) and 27 of test and config.

### What the tooling re-ran

Before the commit, `putnami lint,test,build --impacted --dry-run` selected
every project, because the repository has no trunk ref (E2); with
`--baseline HEAD`:

```
  --impacted: diffs against HEAD at e2c72c2 (from --baseline).
  --impacted: bun.lock changed: @putnami/typescript attributes the change to 2 of the 7 project(s) it watches it for.
  --impacted: package.json changed: @putnami/typescript attributes the change to 1 of the 7 project(s) it watches it for.
  --impacted: putnami.workspace.json changed: @putnami/typescript attributes the change to 1 of the 7 project(s) it watches it for.
putnami: dry-run mode — showing plan only
  conduit      lint~format, lint~check, test~generate … test~test, build~generate … build~infra
  bookmarks    lint~format, lint~check, test~*, build~*
  articles, comments, identity, kernel, profiles   build~generate, test~generate (dependency builds)
  35 jobs  ·  108 edges  ·  7 projects (2 selected · 5 dependency builds)
  cache: 31 unknown until an upstream task runs · 4 no cache
  by command: build 13, lint 4, test 18
```

(per-task lines condensed; each was `UNKNOWN: depends on bookmarks lint~check`
or `NO-CACHE` for the test environment, E3).

The real run, `putnami lint,test,build --impacted --baseline HEAD --enforce-coverage`:
`28 succeeded, 5 cached` in 6.7 s; the cache served the five upstream
`build~generate` tasks (kernel, identity, profiles, articles, comments); lint,
type-check and tests ran for `bookmarks` (2 tests, 100 % coverage) and
`conduit` (10 tests). None of the existing domain tests re-ran, which is right:
nothing they depend on changed. "Change size against HEAD: 29 files +508 -9".

Then, outside the Putnami cache: `putnami build --projects conduit --types --compile`
(4.8 s), the Hurl suite (3 s), the E2E suite (2 min 48 s) and the bookmarks
spec (3.4 s).

### Existing tests that broke

None. Two type errors in the new code on the way (E1 and a test typing), both
caught by `putnami test` before anything ran.

## Compared with the 0.7.1 run

The 0.7.1 modular run is `implementations/putnami-modular/` on branch
`work/adoring-thompson-4y8k45-putnami-modular` (read with `git show`, after
this run's brief and evolution were done). Same brief, same addendum, same
evolution, same oracles; this run used the canary CLI and packages
(`0.7.2-20261218…`). Both runs chose the same cut (kernel, identity,
profiles, articles, comments, then a `bookmarks` domain for the evolution) and
the same enforcement (declared edges, package `exports`, private
repositories), so the differences below come mostly from the framework.

### Frictions

0.7.1 frictions, one by one (its numbering):

| 0.7.1 friction | This run |
|---|---|
| F1 `putnami init` creates a nested git repository | **Gone**: init printed "Git repository reused" |
| F2 the project graph is stale after a series of `deps add` | **Gone**; replaced by noise: a `declared_edge` warning per edge on every command until the imports exist (F4 here) |
| F3 a library module exported as a factory gets no test database | **Gone**: every domain exports a factory (`identityModule()`) and `putnami test` gave each library its own Postgres database, first try |
| F4 adding `infra/requirements.json` does not invalidate a cached failure | **Not met**: the libraries got `infra/requirements.json` without my writing one |
| F5 `require()` not met by a sibling module's public provider, wrong fix named | **Not met**: the `AI.md` DI example now shows `composeModules()` for sibling modules; used from the start |
| F6 `Repository.exists()` ignores non-key columns; `save()` hides the database error | **Not met** (raw SQL for inserts); the only `exists` trouble was a name clash with the base method (E1 here) |
| F7 `.inject()` on an endpoint replaces a preset's | **Not met** (no presets used) |
| F8 a root provider cannot depend on a composed module's public provider | **Not met** (the seed resolves services from the container in a plugin's `start()`) |
| F10 a scoped provider in a module resolves its deps in the root | **Not met** (no scoped provider) |
| F12 serving a file from outside the workspace: an ignored option, then a silent 404 | **Still there, but explicit**: `doc/static-files.md` now says a `from` outside the workspace fails the build; I copied the two files (F6 here) |
| F13 `<Style href>` renders `<style href>` | **Gone**: it renders `<link rel="stylesheet">` |
| F14 where to widen the page CSP | **Improved, still costs**: `@putnami/web` `doc/configuration.md` documents `react({ securityHeaders })`, but the default policy still blocks the theme's icons and only Playwright's "element is not visible" said so (F8 here) |
| F15 running the shared Playwright suite from a workspace project | **Still there**: `NODE_PATH` for `@playwright/test`, and now the test type-check also reads `playwright.config.ts` (F10 here) |
| F16 nothing stops a domain from importing another's internals | **Still there** (F12 here), plus `deps add` writes a cycle before refusing it |
| F17 `--impacted` sees no tracked change in a workspace that is a subfolder of the repository | **Appears fixed**: with `--baseline HEAD` the CLI attributed the changed tracked files (`bun.lock`, `package.json`, `putnami.workspace.json`) to the projects that read them; without a baseline it still selects everything (E2 here) |
| E2 a build fails on a regenerated `http-routes.json`, then reruns | **Improved**: now a warning ("the worktree now holds the regenerated files; commit them"), the build succeeds |
| E3 `putnami serve` restarts on files Playwright writes | **Not met** (E2E ran against the executable, artifacts under `test-results/`) |

New in this run: F1 (the init channel does not reach the package catalog),
F2 (completions warning), F3 (`context pack` does not list the `AI.md`
paths its guidance promises), F4 (`declared_edge` noise), F5 (no HS256
signer beside `hmacJwtStrategy`), F7 (`redirect()` throws, a silent skip in
my code), F9 (the executable's path is not printed and it needs
`.gen/public` in its working directory), F11 (`lint` rewrote the vendored
stylesheet), E3 (dry run cannot predict cache hits; also seen in the
single-app run of the first round).

| Count | 0.7.1 | Canary |
|---|---|---|
| Friction entries (brief) | 15 (+2 withdrawn, caused by the brief) | 12 |
| Friction entries (evolution) | 2 (+1 withdrawn) | 3 |
| Turns lost to frictions, as logged (brief) | ~39 | ~25 |
| Minutes lost to frictions, as logged (brief) | ~61 | ~34 |
| Frictions in DI and module composition (F3, F5, F8, F10 in 0.7.1) | 4, ~17 min | 0 |

### Cost and timeline

| | 0.7.1 | Canary |
|---|---|---|
| Wall time, brief (start to report) | 32 min (22:23:44 to 22:56) | 31 min (16:36:55 to 17:08) |
| First source file | +2 min | +4 min |
| First request served | +9 min | +10 min |
| Hurl fully green | +10 min (first run) | +10 min (first run) |
| First HTML page | +13 min | +12 min |
| E2E fully green | +23 min (development server), +29 min (executable) | +26.5 min (executable; one full run on the dev server at +18 min with 16 failures) |
| Turns, brief | 255 for brief and evolution together (session records) | about 160 (my estimate; the session records are authoritative) |
| Wall time, evolution (start to all suites green) | ~10 min (22:55 to 23:05) | 5.3 min (17:08:12 to 17:13:31) |
| Turns, evolution | in the 255 | about 20 (estimate) |
| Evolution: bookmarks Hurl and E2E green | +2 min, first run | +1.6 and +1.8 min, first run |
| Evolution: hand-written lines | ~450 added, 12 removed, 3 projects | ~364 added, 7 removed, 2 projects (`articles` untouched: `byIds` was already public) |
| Evolution: what the tooling re-ran | `--impacted --baseline HEAD` missed `articles` and `comments` (F17); `--all` re-ran 65 tasks, 7 cached, untouched domains included | `--impacted --baseline HEAD`: 2 projects selected, 28 tasks ran, 5 served from cache (the upstream `build~generate`); untouched domains not re-run |
| Hand-written lines, brief | ~3,390 (402 of tests) | ~3,140 (402 of tests) |

The brief took about the same wall time. The hours went elsewhere: in 0.7.1
about a third of the time to green went to module composition and library
test databases (F3, F5, F8, F10); here the four domains and the API were green
by +10 min with no DI friction, and the time went to the frontend (the
`redirect()` trap, the CSP, the executable's assets), which the 0.7.1 run met
in other forms.

### Tests

| Project | 0.7.1 (brief → evolution) | Canary (brief → evolution) |
|---|---|---|
| kernel | 2 | 2 |
| identity | 3 | 4 |
| profiles | 2 | 2 |
| articles | 3 → 4 | 5 |
| comments | 2 | 3 |
| bookmarks | – → 2 | – → 2 |
| conduit | 6 | 9 → 10 |
| Total | 18 → 21 | 25 → 28 |
| Hurl | 157 / 157, bookmarks 22 / 22 | 157 / 157, bookmarks 22 / 22 |
| E2E `ssr` | 92 passed, 48 skipped; bookmarks 2 / 2 | 92 passed, 48 skipped; bookmarks 2 / 2 |
