# Report: RealWorld, Putnami modular monolith (canary)

Framework: Putnami TypeScript on the canary channel. CLI
`putnami 0.7.2-20261219120029-c50acfb7f`; extension `@putnami/typescript`,
template `typescript-web-database` and the packages `@putnami/application`,
`@putnami/database`, `@putnami/runtime` and `@putnami/web`, all
`0.7.2-20261219120029-c50acfb7f`; Bun 1.4.5 (pinned by `putnami.lock.json`).

## Results

| Check | Result |
|---|---|
| Hurl (`specs/api/run-api-tests-hurl.sh`, unmodified) | 13 / 13 files, 157 / 157 requests |
| E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`) | 92 passed, 0 failed, 48 skipped (the suite's own SPA-only skips), no flaky test |
| Lint (`putnami lint`, Biome) | clean, 6 projects |
| Type-check (`putnami build`) | clean, 6 projects |
| Tests (`putnami test`) | 31 / 31: identity 5, profiles 4, articles 6, comments 4, bookmarks 4, conduit 8; each suite on its own isolated, migrated database |
| Evolution oracle | `bookmarks.hurl` 22 / 22 requests, `bookmarks.spec.ts` 2 / 2 |
| Import boundaries (`putnami validate`) | 11 checks passed |
| Production build | `putnami build --projects conduit --types --compile` writes one executable, `.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64`; both suites ran against it |
| `putnami lint,test,build --impacted --enforce-coverage` | 43 tasks succeeded, 10 cached |

How to run them: start PostgreSQL, then from `implementations/putnami-modular/`:

```bash
putnami build --projects conduit --types --compile
# E2E: the config starts the executable on port 3000 (DATABASE_URL defaults to the local server)
NODE_PATH=$PWD/apps/conduit/node_modules TEST_MODE=ssr API_BASE=http://localhost:3000/api \
  node apps/conduit/node_modules/@playwright/test/cli.js test -c playwright.config.ts
# Hurl, with the executable running on port 3000
HOST=http://localhost:3000 ../../specs/api/run-api-tests-hurl.sh
```

`@playwright/test` 1.63.0 (the version of the pre-installed browser) is a
development dependency of `conduit`, added with `putnami deps add`; the specs
import it from outside the workspace, hence `NODE_PATH`.

## Timeline (UTC, 2026-12-19)

| Checkpoint | Time |
|---|---|
| Start | 18:26 |
| First source file written (`libs/identity/src/errors.ts`) | 18:30 |
| First page served (`putnami serve`, placeholder home page) | 18:34 |
| First Hurl file green | 18:35 |
| Hurl fully green (13 / 13 on the first run) | 18:35 |
| First E2E run (89 passed, 3 failed) | 18:42 |
| E2E fully green, against the production executable | 18:48 |
| Tests, lint and `--impacted` run green | 18:53 |
| End of the brief (report written) | 18:56 |

Wall time of the brief: about 30 minutes, about 120 turns.

## Learning: what I read before the first source file

| Source | Size |
|---|---|
| `putnami --help`, `putnami init --help`, `putnami help --all`, `putnami help projects create`, `putnami help deps add` | ~10 KB of help |
| Workspace `AGENTS.md`, `apps/conduit/AGENTS.md`, `.agents/skills/putnami-add-table/SKILL.md` | ~7 KB |
| `putnami context pack --task web-app --project conduit` (`@putnami/web` `doc/build-a-web-app.md`) | 15 KB |
| `@putnami/application` `AI.md` (modules, `composeModules`, `visibility`) | 13 KB |
| `@putnami/database` `AI.md`, `@putnami/web` `AI.md` | 12 KB + 14 KB |
| `@putnami/database` `doc/test-database.md` ("In a library that owns tables and migrations") | 10 KB |
| `@putnami/application` `doc/authentication.md` (HS256 strategy, `onError` reshaping), `doc/static-files.md` (first 60 lines), `doc/endpoint-builder.md` (422 recipe) | ~12 KB |
| Type declarations: `provideRepository`, `Registration`, `HttpException`, `hmacJwtStrategy` | ~6 KB |

About 100 KB in all; nothing from putnami.dev was needed, the packages ship
their guides. Later lookups: `doc/plugins.md` (seed), `@putnami/web`
`doc/document-management.md` and `doc/configuration.md` (stylesheets, CSP),
`.agents/skills/putnami-build-for-production` and `putnami-test-with-database`.

## Code

Non-blank lines of hand-written TypeScript (comments included), counted with
`find <dir> -name '*.ts' -o -name '*.tsx' | xargs cat | grep -cvE '^\s*$'`:

| Area | Lines |
|---|---|
| Domain `identity` (users, passwords, JWT, auth strategies, error body) | 273 |
| Domain `profiles` (follows) | 106 |
| Domain `articles` (articles, tags, favorites, feed) | 421 |
| Domain `comments` | 125 |
| API routes (`apps/conduit/src/api`, 19 endpoints) | 205 |
| Frontend: pages, loaders, actions (`src/app`) | 884 |
| Frontend: components and shared helpers (`src/components`, `src/lib`) | 531 |
| App server helpers and seed (`src/server`), composition (`src/main.ts`) | 199 |
| Tests (4 domain suites, 1 application suite) | 513 |
| Config (`playwright.config.ts`, `putnami.json`, `conf/.env.yaml`) | 41 |

The database code is inside each domain (tables, inline migrations,
repositories). Generated files (`schema/http-routes.json`,
`infra/requirements.json`, `.gen/`) and the template's files left as created
(`serve.ts`, `error.tsx`, `not-found.tsx`, `tsconfig.json`, `biome.json`) are
not counted.

## Architecture

```
identity  <-  profiles  <-  articles  <-  comments
    ^             ^             ^             ^
    +-------------+------ conduit (application) ------+
```

`putnami projects deps`:

```
identity -> (none)
profiles -> identity
articles -> identity profiles
comments -> articles identity profiles
conduit  -> articles comments identity profiles
```

- Four library projects, one per domain, each exporting one Putnami module
  (`identityModule`, `profilesModule`, `articlesModule`, `commentsModule`). A
  module owns its tables and inline migrations, registers its repositories with
  `visibility: 'private'`, provides its one service with `visibility: 'public'`,
  and `require()`s the services of the domains it uses. `conduit` composes them
  with `composeModules()`, adds `sql({ autoApply: true })`, `api({ prefix:
  '/api' })` and `react()`, and builds into one executable.
- The cut follows the brief: identity owns accounts and tokens; profiles owns
  follows and shows users as profiles; articles owns articles, tags and
  favorites (tags and favorites only exist through an article, so they did not
  earn a domain each); comments owns comments. There is no foreign key between
  domains: ids cross the boundary as values, and the articles domain tells its
  listeners (`onArticleDeleted`) before it deletes an article, so the comments
  domain removes that article's comments in the same request transaction.
- The API endpoints and the page loaders and actions inject the same services;
  no page calls the API over HTTP. Validation and the RealWorld error body live
  in the domains (`conduitError(status, field, message)`); the API answers them
  through a global `onError`, the pages turn them into `.error-messages`.
- Authentication: `authenticate()` with `hmacJwtStrategy({ scheme: 'Token' })`
  for the API, and a cookie strategy for the pages, whose session token is in an
  httpOnly cookie.
- Pages are server-rendered and hydrated; every form is a plain HTML form
  posting to a page action, which redirects, so each interaction works without
  JavaScript. Only the editor's tag input needs the hydrated page.
- Boundaries: the workspace holds the import boundaries (`putnami validate`
  refuses a deep import such as `articles/src/articles.table` and an import of a
  project the package does not declare; both tried and refused), and DI
  visibility holds the module boundaries at run time (the identity suite checks
  that the users repository cannot be resolved from outside its module).
  Nothing stops a domain's raw SQL from reading another domain's table: the
  database is shared, with one schema.
- Each domain's tests run against their own isolated database, migrated with
  that domain's migrations only; the domains they depend on are replaced by
  in-memory fakes of their public services.

## What the modular structure cost and gave

Cost, compared with one project: four more `projects create` and twelve
`deps add` calls (about two minutes of CLI time), one composition error at
first start (modules that `require()` each other must be composed with
`composeModules`; the error said so and named the fix), and three frictions
that one project would not have met (F1, private repositories; the cross-domain
cascade on article deletion, solved with a listener; fakes for the domain
tests). The test fakes are about 100 lines.

Gain: each domain's tests run alone on their own small database and stay
cached when another domain changes; `--impacted` follows the graph (against
`--baseline HEAD`, a change to `comments` selects `comments` and `conduit`,
and the three domains below only as dependency builds); `putnami validate` turns
a boundary violation into a build error with the fix in the message; the
application's composition (`src/main.ts`) reads as the list of domains.

## Not finished

Nothing in the brief. The debug interface (`window.__conduit_debug__`) reports
the auth state and the user but `getToken()` answers `null`, since the token
stays in the httpOnly cookie; the suite only reads it in SPA mode.

## Evolution: article bookmarks

The feature became a sixth domain project, `libs/bookmarks`, rather than a
part of `articles`: bookmarks are private to a user, are not part of the
article object, and only need an article's id and its list shape, which the
articles domain already exposed (`ref()`, `summaries()`, `onArticleDeleted()`).
No existing domain changed.

### Timeline (UTC)

| Checkpoint | Time |
|---|---|
| Start of the task | 18:55:34 |
| First file edited (`putnami projects create bookmarks`; first hand-written file at 18:55:56) | 18:55:41 |
| Hurl bookmarks green (22 / 22 requests, first run) | 18:56:57 |
| Bookmarks E2E green (2 / 2, first run) | 18:57:03 |
| All suites green again (Hurl 13 / 13, E2E 92 / 0 / 48, lint, tests, build) | 18:59:57 |

About 4.5 minutes and 15 turns; nothing failed on the way.

### Files

| Project | File | Lines |
|---|---|---|
| `bookmarks` (new) | `src/bookmarks.table.ts` (table, migration) | +35 |
| | `src/bookmark.service.ts` | +60 |
| | `src/index.ts` (module) | +14 |
| | `test/bookmarks.test.ts` (own database, fake `ArticleService`) | +104 |
| | `package.json`, `putnami.json`, `tsconfig.json`, `README.md`, `infra/requirements.json` (template and generated) | +58 |
| `conduit` | `src/api/articles/[slug]/bookmark/post.ts`, `delete.ts`, `src/api/user/bookmarks/get.ts` | +35 |
| | `src/app/bookmarks/loader.ts`, `page.tsx` | +51 |
| | `src/app/article/[slug]/loader.ts`, `action.ts`, `page.tsx` | +48 −9 |
| | `src/app/layout.tsx` (navbar link), `src/main.ts` (compose the module) | +10 −2 |
| | `package.json` (`bookmarks` dependency), `schema/http-routes.json` (generated) | +59 |
| workspace | `putnami.workspace.json`, `package.json`, `bun.lock` (written by `projects create` and `deps add`) | +17 −1 |
| workspace | `playwright.evolution.config.ts` | +8 |

Two projects touched, one of them new; `identity`, `profiles`, `articles` and
`comments` unchanged.

### What the tooling re-ran

`putnami lint,test,build --impacted --dry-run` before the commit, with the
default baseline, selected all six projects (69 jobs): on this branch the
whole workspace is new relative to the trunk (E1). Against the last commit:

```
$ putnami lint,test,build --impacted --baseline HEAD --dry-run
  --impacted: diffs against HEAD at 846f0c9 (from --baseline).
  --impacted: playwright.evolution.config.ts changed at the workspace root and belong to no project — they select nothing on their own.
  ...
  33 jobs  ·  93 edges  ·  6 projects (2 selected · 4 dependency builds)
  cache: 29 unknown until an upstream task runs · 4 no cache
  by command: build 12, lint 4, test 17
```

The real run (`--impacted --baseline HEAD --enforce-coverage`): 24 tasks ran,
7 were served by the cache, all the `generate` steps of the four unchanged
domains (`identity`, `profiles`, `articles`, `comments` `build~generate`, and
`profiles`, `articles`, `comments` `test~generate`). Only the `bookmarks` (4
tests) and `conduit` (8 tests) suites ran; the suites of the four other
domains were neither selected nor re-run.

### Broken tests

None. No existing test, Hurl file or E2E test broke; the bookmark button is
rendered once, in the banner, because the E2E locator
`[data-testid="bookmark-button"]` is strict.

## Compared with earlier runs

The two earlier modular runs, read with `git show` once this run's brief and
evolution were done: `origin/work/adoring-thompson-4y8k45-putnami-modular`
(CLI and packages 0.7.1, 2026-12-17) and
`origin/work/adoring-thompson-4y8k45-putnami-modular-canary` (canary
`0.7.2-20261218…`, 2026-12-18). Same brief, addendum, evolution and oracles.
The three runs reached the same results (Hurl 157 / 157, E2E 92 / 0 / 48,
bookmarks 22 / 22 and 2 / 2). This run used canary `0.7.2-20261219120029`.
Its cut differs in one point: no `kernel` project; the RealWorld error helper
lives in `identity`, which every other domain already depended on.

### Frictions of the earlier runs

0.7.1 run (its numbering):

| 0.7.1 friction | This run |
|---|---|
| F1 `putnami init` creates a nested git repository | **Gone** (no `.git` in the workspace) |
| F2 project graph stale after a series of `deps add` | **Gone**: `projects deps` was right after twelve `deps add` |
| F3 a library module exported as a factory gets no test database | **Not met** (modules exported as instances); `doc/test-database.md` now documents both forms |
| F4 `infra/requirements.json` does not invalidate a cached failure | **Not met**: the build wrote each library's file |
| F5 sibling `require()`: the error named the wrong fix | **Gone**: I met the same error, and it now says "compose them with `composeModules([identity, profiles])`"; fixed in one turn, not a friction |
| F6 `exists()` ignores non-key columns; `save()` hides the database error | **Not met** (`findOne` for slugs); `AI.md` now documents `RepositoryError` with `code`, `pgCode`, `constraint` |
| F7 a second `.inject()` replaces a preset's | **Not met** (no presets) |
| F8 a root provider cannot depend on a module's public provider | **Not met**; the nearest case is F4 here (a plugin cannot resolve a provider) |
| F10 a scoped provider in a module resolves in the root | **Not met** (no scoped provider) |
| F12 file outside the workspace: ignored option, silent 404 | **Still there, now explicit**: the build fails with a message that names the rule (F3 here); a symbolic link works where the earlier runs copied the files |
| F13 `<Style href>` renders `<style href>` | **Gone**: it renders `<link rel="stylesheet">` |
| F14 where to widen the page CSP | **Still there** (F5 here), cheaper: `react({ securityHeaders })` now works, but the default policy still blocks the theme silently |
| F15 running the shared Playwright suite | **Improved**: `NODE_PATH` is still needed, but a `playwright.config.ts` at the workspace root belongs to no project, so no type-check reads it; not logged, no turn lost |
| F16 nothing stops a deep import into another domain | **Gone**: the library template writes `exports`, and `putnami validate` refuses a deep import and an undeclared project, with the fix in the message (both tried) |
| F17 `--impacted` blind in a workspace nested in the repository | **Gone**: `--baseline HEAD` attributes the change correctly |
| E2 regenerated `http-routes.json` fails the build, then reruns | **Gone**: a warning, the build succeeds |
| E3 `serve` restarts on Playwright's files | **Not met** (E2E against the executable) |

Earlier canary run (its numbering):

| Canary friction | This run |
|---|---|
| F1 the init channel does not reach the package catalog | **Gone**: `init --channel canary` installed the canary template and pinned the catalog at once |
| F2 completions warning on `upgrade` in a workspace | **Gone** |
| F3 `context pack` does not list the `AI.md` paths | **Gone**: `init` and `context pack` print them, with token estimates |
| F4 `declared_edge` warnings on every command until imports exist | **Still there** (ten warnings per command for a few minutes); not logged, no turn lost |
| F5 no HS256 signer beside `hmacJwtStrategy` | **Gone**: `signHmacJwt` exists; the gap moved to its inverse, no exported verifier for a cookie (F2 here) |
| F6 theme files outside the nested workspace | **Still there** (F3 here) |
| F7 `redirect()` throws, a redirect built ahead skips the work | **Not met** (always `return redirect(...)`) |
| F8 default CSP blocks the theme's icons, seen as "element is not visible" | **Still there** (F5 here), same symptom, same cost |
| F9 the executable's path is not printed; it needs its working directory | **Still there** (F6 here), one turn; the build-for-production skill now says where it is and where to start it |
| F10 the test type-check reads `playwright.config.ts` | **Not met** (config at the workspace root) |
| F11 `lint` rewrites files, a vendored stylesheet included | **Half**: `lint` still formats in place ("lint --fix rewrote 4 files"), but left the symlinked theme alone; not logged |
| F12 no rule on allowed edges; `deps add` writes a cycle | **Improved**: `putnami validate` holds the import boundaries; edge rules by tag and the cycle not tried |
| E1 repository method named `exists` clashes | **Not met** |
| E2 `--impacted` selects everything without a trunk ref | **Changed**: the trunk is found, but on a branch where the workspace is new every project is still selected (E1 here) |
| E3 the dry run cannot predict cache hits | **Still there**: 29 of 33 jobs `UNKNOWN`, the real run served 7; not logged |

New in this run: F1 (`provideRepository` has no `visibility`), F2 (no HS256
verifier for a cookie), F4 (a plugin cannot resolve a provider at start).

| Count | 0.7.1 | Canary (12-18) | Canary (12-19, this run) |
|---|---|---|---|
| Friction entries, brief | 15 (+2 withdrawn) | 12 | 6 (one written after the fact) |
| Friction entries, evolution | 2 (+1 withdrawn) | 3 | 1 |
| Turns lost, as logged (brief) | ~39 | ~25 | ~8 |
| Minutes lost, as logged (brief) | ~61 | ~34 | ~19 |
| Frictions in DI and module composition | 4, ~17 min | 0 | 2 (F1, F4), ~7 min |

### Cost and timeline

| | 0.7.1 | Canary (12-18) | Canary (12-19, this run) |
|---|---|---|---|
| Wall time, brief (start to report) | 32 min | 31 min | 30 min (18:26 to 18:56) |
| First source file | +2 min | +4 min | +4 min |
| First request / page served | +9 min | +10 min | +8 min (`/api/tags` and the placeholder page) |
| Hurl fully green | +10 min, first run | +10 min, first run | +9 min, first run |
| First full E2E run | not recorded | +18 min, 16 failed | +16 min, 3 failed |
| E2E fully green (executable) | +29 min (+23 on the dev server) | +26.5 min | +21.5 min |
| Turns, brief | 255 for brief and evolution together (session records) | ~160 (estimate) | ~125 (estimate; the session records are authoritative) |
| Wall time, evolution | ~10 min | 5.3 min | 4.4 min (18:55:34 to 18:59:57) |
| Turns, evolution | in the 255 | ~20 (estimate) | ~15 (estimate) |
| Evolution: bookmarks Hurl / E2E green | +2 / +2 min, first run | +1.6 / +1.8 min, first run | +1.4 / +1.5 min, first run |
| Evolution: projects touched | 3 (one new; `articles` gained `byIds`) | 2 (one new) | 2 (one new) |
| Evolution: hand-written lines | ~450 added, 12 removed | ~364 added, 7 removed | ~361 added, 11 removed (109 domain, 104 domain test, 140 application, 8 config) |
| Evolution: what `--impacted` re-ran | missed `articles` and `comments` (F17); `--all` re-ran 65 tasks, 7 cached | `--baseline HEAD`: 2 selected, 28 ran, 5 cached | `--baseline HEAD`: 2 selected, 24 ran, 7 cached (all upstream `generate` steps); no other domain's suite re-ran |
| Hand-written lines, brief | ~3,390 (402 of tests) | ~3,140 (402 of tests) | ~3,300 (513 of tests) |

### Tests

| Project | 0.7.1 (brief → evolution) | Canary 12-18 (brief → evolution) | This run (brief → evolution) |
|---|---|---|---|
| kernel | 2 | 2 | – (no kernel) |
| identity | 3 | 4 | 5 |
| profiles | 2 | 2 | 4 |
| articles | 3 → 4 | 5 | 6 |
| comments | 2 | 3 | 4 |
| bookmarks | – → 2 | – → 2 | – → 4 |
| conduit | 6 | 9 → 10 | 8 |
| Total | 18 → 21 | 25 → 28 | 27 → 31 |
| Hurl | 157 / 157; bookmarks 22 / 22 | 157 / 157; bookmarks 22 / 22 | 157 / 157; bookmarks 22 / 22 |
| E2E `ssr` | 92 / 0 / 48; bookmarks 2 / 2 | 92 / 0 / 48; bookmarks 2 / 2 | 92 / 0 / 48; bookmarks 2 / 2 |

### Reading

The wall time of the brief barely moves (32, 31, 30 minutes): an agent that
writes the same 3,000 lines spends most of its time writing and running the
suites. What moved is where the lost time goes. The 0.7.1 run lost about an
hour of turns, logged, to module composition, library test databases, assets
and the E2E harness; this run lost about 19 minutes, and the composition
error it met now carries its own fix. The fixes since the last canary run
show in the setup (canary template and catalog at init, `context pack`,
`signHmacJwt`, `exports` and `putnami validate` for boundaries); what remains
is at the edges of the framework: files outside the workspace, the default
CSP, the compiled executable's path, the impact of a change on a branch where
the workspace is new, and two missing pieces of the module story (a private
`provideRepository`, a plugin that uses providers at start).
