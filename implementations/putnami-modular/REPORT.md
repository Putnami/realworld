# Report: RealWorld as a Putnami modular monolith (canary)

## Versions

- CLI: `putnami 0.8.0-20261221082107-f34c32b57` (`putnami upgrade --global --channel canary`)
- `@putnami/typescript` extension: `0.8.0-20261221123246-15900aa5a`; `@putnami/dev`: `0.8.0-20261221082107-f34c32b57`
- Framework packages (`putnami upgrade --channel canary` in the workspace, right after `putnami init`):
  `@putnami/web`, `@putnami/application`, `@putnami/database`, `@putnami/runtime`
  all `0.8.0-20261221123246-15900aa5a`
- Template `typescript-web-database`: `0.8.0-20261220111912-08adec212`
- Bun 1.4.5 (installed by `putnami init` under the Putnami home), PostgreSQL 16, Hurl 8.0.0, Playwright 1.63.0

## Results

| Check | Result |
|---|---|
| Hurl, unmodified (`specs/api/run-api-tests-hurl.sh`) | 13 / 13 files, 157 / 157 requests, against `putnami serve` and against the production executable |
| E2E, `TEST_MODE=ssr`, unmodified | 92 passed, 0 failed, 48 skipped by the suite itself (SPA-only tests), against the production executable, 2.8 min |
| Lint (`putnami lint`) | pass (Biome; 7 warnings: `img` without width or height, one `await` in a loop in the seed) |
| Type-check and tests (`putnami test`) | pass: 21 tests in 5 projects, each on its own isolated database; coverage 84 to 100% in the domains, 69% in the app |
| `putnami lint,test,build --impacted --enforce-coverage` | pass (44 tasks, 9 from the cache) |
| Import boundaries (`putnami validate`) | pass; a planted import of `identity/src/users.table` from `profiles` fails it |
| Production build (`putnami build --projects conduit --types --compile`) | pass: one executable, `serve.bundled-linux-x64`, run from `apps/conduit` with `DATABASE_URL` |

## Timeline (UTC, 2026-12-21)

| Checkpoint | Time | From start |
|---|---|---|
| Start | 12:47:04 | 0 |
| Workspace initialized, canary checked | 12:47 | +0 min |
| First source file written (`domains/identity/src/errors.ts`) | 12:51:56 | +5 min |
| All four domains green in their own tests | 12:55 | +8 min |
| First page served (`putnami serve conduit`) | 12:57 | +10 min |
| First Hurl file green | 12:58 | +11 min |
| Hurl fully green (157 / 157, first run) | 12:58 | +11 min |
| E2E first full run (lost to watch restarts, F4) | 13:01 to 13:11 | |
| E2E fully green (production executable) | 13:22 | +35 min |
| Report written, brief done | 13:25 | +38 min |

## Learning: what I read before the first source file

| Source | Size |
|---|---|
| `experiments/next-vs-putnami/README.md`, `BRIEF.md`, `BRIEF-MODULAR.md`, `evolution/EVOLUTION.md` | 10 KB |
| `putnami --help`, `putnami init --help`, `putnami projects create --help`, `putnami context --help`, `putnami help --all` (grepped), `putnami deps --help`, `putnami deps add --help` | 8 KB |
| Workspace `AGENTS.md` | 2.4 KB |
| `apps/conduit/AGENTS.md` and the template's sources (`main.ts`, items/tags table and service, pages, loader, action, test) | 9 KB |
| `putnami context pack --project conduit` | 1.5 KB |
| `AI.md` of `@putnami/runtime`, `@putnami/application`, `@putnami/web`, `@putnami/database` | 44 KB |
| `@putnami/runtime` `doc/dependency-injection.md` | 17 KB |
| `@putnami/application` `doc/authentication.md` | 11 KB |
| `@putnami/database` `doc/test-database.md` | 10 KB |
| `@putnami/application` `doc/plugins.md` (seed plugin, `composeModules`), `@putnami/runtime` `doc/error-handling.md` (excerpts) | 5 KB |
| `@putnami/application` `testing/test-app.d.ts`, `runtime/src/error/http.exception.d.ts` | 5 KB |
| putnami.dev: `llms.txt` (grepped), "Share code between projects" | 4 KB |
| The spec: `specs/e2e/SELECTORS.md`, frontend `templates.md`, `routing.md`, `styles.md`, the E2E helpers and the specs that run in `ssr` mode, the Hurl files (grepped for status codes and error bodies) | ~150 KB |

During the build I also read `web/doc/document-management.md` (stylesheets),
`web/doc/data-loading.md` (redirects from loaders), `web/doc/forms-and-actions.md`
(cookies on a redirect), `web/doc/configuration.md` (CSP) and
`application/doc/static-files.md`, in excerpts.

## Code

Hand-written, non-blank lines of `.ts` and `.tsx` under each project's `src/`
and `test/`, counted with
`cat <files> | grep -v '^\s*$' | wc -l`. Excluded: `apps/conduit/public/`
(the shared theme `styles.css` and `default-avatar.svg`, copied from
`assets/`), generated files (`schema/http-routes.json`,
`infra/requirements.json` of the libraries, `.gen/`), manifests and lockfiles.

| Area | Project | Lines |
|---|---|---|
| Database and domain services | `identity` 205, `profiles` 107, `articles` 353, `comments` 125 | 790 |
| API (endpoints and request helpers) | `conduit` `src/api`, `src/http` | 197 |
| Frontend (pages, loaders, actions, components, view helpers) | `conduit` `src/app`, `src/components`, `src/web`, `src/lib` | 1,295 |
| Composition and seed | `conduit` `src/main.ts`, `src/seed.ts`, `src/serve.ts` | 130 |
| Tests | `identity` 59, `profiles` 57, `articles` 105, `comments` 70, `conduit` 71 | 362 |
| Config | `apps/conduit/playwright.config.ts` | 17 |
| Total | | ~2,790 |

## Architecture

One Putnami workspace, five projects:

```
conduit (application)
├── identity   users, registration, login, password hashing, JWT
├── profiles   follows, profiles seen by a viewer        → identity
├── articles   articles, tags, favorites, feed           → profiles, identity
└── comments   comments                                  → articles, profiles, identity
```

`putnami projects deps` for each project:

```
conduit  → articles, comments, identity, profiles
comments → articles, identity, profiles
articles → identity, profiles
profiles → identity
identity → (none)
```

- Each domain is a `typescript-library` project that owns its tables and
  migrations (inline SQL, one migration namespace per domain) and exports one
  module factory (`identityModule()`, ...). The repositories are registered
  `visibility: 'private'`; the one service of each domain is `public`, and a
  domain `.require()`s the services of the domains it uses.
- No foreign key crosses a domain. The articles domain announces deletions
  through `ArticleService.onDelete(listener)`, and the comments domain
  subscribes in its service's constructor, so deleting an article deletes its
  comments without `articles` knowing about `comments`.
- The only thing the domains share is the RealWorld error shape, which
  `identity` exports as `conduitError()` (an `HttpException` with
  `{ errors: { field: [message] } }`), turned into the response by one
  `onError` in the application.
- The application composes the four modules with `composeModules` (F2),
  authenticates every request with `hmacJwtStrategy` (`Authorization: Token`
  for the API, the httpOnly `session` cookie for the pages), serves the API
  with `api({ prefix: '/api' })` and the pages with `react()`. Endpoints,
  loaders and actions inject the same domain services; no page calls the API.
- Pages are server-rendered and hydrated; forms are `<Form>` posts to actions
  (they also work without JavaScript). The editor keeps its tag list in React
  state and posts it as one JSON field; a tag typed without Enter still counts.
  Article bodies are rendered from Markdown on the server, with raw HTML
  escaped first.
- A start plugin seeds `johndoe` (and `janedoe`, for a second author) through
  the domain services, once.

Why this cut: it follows the RealWorld resources and their dependencies,
which form a chain without cycles (comments hang on articles, articles show
profiles, profiles show users). Tags and favorites stay in `articles`: they
have no life of their own and every query that reads them reads articles.

## What the modular structure cost and gave

Cost, compared with one project:

- Composition: the domains must be composed with `composeModules`, in the
  application and in each domain's tests (F2), and each domain's test starts
  its dependencies' modules with `autoApply` to get their tables (F3).
- Some plumbing a single project would not have: four module factories, a
  `require()` per dependency, an explicit deletion hook in place of a foreign
  key, list queries that fetch authors through `ProfileService.profilesOf()`
  instead of a join, and `deps add` for each edge (F1 for the noise).
- The boundaries hold for imports only (F6).

Gain:

- Each domain is tested alone against its own database, in about 1.5 s, and
  the cache replays the domains a change does not reach.
- The import boundaries are checked (`validate~imports`, and the type check
  through `exports`), with a clear message.
- The graph (`putnami projects deps`) is the architecture, and the evolution
  task below measures what `--impacted` makes of it.

## Not finished

Nothing in the brief. The 7 lint warnings are left as they are.

## Evolution

Article bookmarks, as `experiments/next-vs-putnami/evolution/EVOLUTION.md`
asks. The change is a new domain project, `bookmarks`, that owns its table
and reaches articles only through the public `ArticleService`: `ref(slug)`
(id of a slug, 404 when unknown), `itemsByIds(ids, viewer)` (list items in a
given order) and `onDelete(listener)` (to drop the bookmarks of a deleted
article). All three already existed, so the `articles` project, and every
other domain, is untouched. The application composes `bookmarksModule()`,
serves the three endpoints, shows the button on the article page, the navbar
link and the `/bookmarks` page.

### Timeline (UTC)

| Checkpoint | Time | From start of the task |
|---|---|---|
| Start of the task | 13:24:14 | 0 |
| First file edited (`putnami projects create bookmarks`) | 13:24:24 | +0 min |
| Hurl bookmarks green (22 / 22, first run) | 13:25:42 | +1.5 min |
| Bookmarks E2E green (2 / 2, first run) | 13:25:52 | +1.6 min |
| All suites green again (Hurl 157 / 157, E2E 92 passed / 48 skipped, bookmarks Hurl and E2E, on the rebuilt production executable; lint, tests, build) | 13:29:38 | +5.4 min |

### Files

| Project | File | Lines (+/-) |
|---|---|---|
| `bookmarks` (new) | `src/bookmark.service.ts` | +59 |
| | `src/bookmarks.table.ts` | +32 |
| | `src/index.ts` | +16 |
| | `test/bookmark.service.test.ts` | +80 |
| | `package.json`, `putnami.json`, `tsconfig.json`, `README.md` (template), `infra/requirements.json` (generated) | +61 |
| `conduit` | `src/api/articles/[slug]/bookmark/post.ts`, `delete.ts`, `src/api/user/bookmarks/get.ts` | +31 |
| | `src/app/bookmarks/loader.ts`, `page.tsx` | +54 |
| | `src/app/article/[slug]/page.tsx`, `loader.ts`, `action.ts`, `src/web/article.ts` | +33 / -6 |
| | `src/app/layout.tsx`, `src/main.ts` | +3 / -1 |
| | `playwright.evolution.config.ts` | +8 |
| | `package.json`; `schema/http-routes.json` (generated) | +1; +58 |
| Workspace root | `package.json`, `putnami.workspace.json`, `bun.lock` (written by the CLI) | +20 / -1 |
| `identity`, `profiles`, `articles`, `comments` | none | 0 |

Hand-written: about 316 lines added and 7 removed (187 in `bookmarks`, of
which 80 are tests; 121 in `conduit`; 8 of config).

### What the tooling re-ran

`putnami lint,test,build --impacted --dry-run` before the commit, without a
baseline, could not find one ("the remote's default branch has no local ref")
and selected every project. With `--baseline HEAD`:

```
--impacted: diffs against HEAD at d400645 (from --baseline).
--impacted: bun.lock changed: @putnami/typescript finds the share of 2 of the 6 project(s) it watches it for moved, 1 of them read the whole file (bun.lock lists no workspace at domains/bookmarks).
--impacted: package.json changed: @putnami/typescript finds the share of 1 of the 6 project(s) it watches it for moved.
--impacted: putnami.workspace.json changed: @putnami/typescript finds the share of 1 of the 6 project(s) it watches it for moved.

  conduit    lint 2, test 7, build 5     (all UNKNOWN or NO-CACHE)
  bookmarks  lint 2, test 6, build 3     (all UNKNOWN or NO-CACHE)
  articles, comments, identity, profiles: test~generate and build~generate only, as dependencies

33 jobs · 95 edges · 6 projects (2 selected · 4 dependency builds)
cache: 29 unknown until an upstream task runs · 4 no cache
by command: build 12, lint 4, test 17
```

The real run (`putnami lint,test,build --impacted --baseline HEAD`): 31 tasks,
8 served from the cache (the `test~generate` and `build~generate` of the four
untouched domains), 23 run, all in `conduit` and `bookmarks`; the tests of
`identity`, `profiles`, `articles` and `comments` did not run. The CLI's
summary: "Change size against HEAD: 26 files +456 -8 (code 23 files +338 -8 ·
tests 1 file +80 -0 · docs 1 file +21 -0 · generated 1 file +17 -0)". A full
`putnami lint,test,build --enforce-coverage` afterwards served 33 tasks from
the cache and ran 29.

The E2E and Hurl suites sit outside the workspace graph: I re-ran them in
full by hand (Hurl 3.4 s, E2E 2.8 min, bookmarks E2E 3.5 s).

### Tests that broke

None. No existing test, unit, Hurl or E2E, failed during the change.

## Compared with earlier runs

The three earlier modular runs, read with `git show` once this run's brief
and evolution were done: `origin/work/adoring-thompson-4y8k45-putnami-modular`
(CLI and packages 0.7.1, 2026-12-17), `...-putnami-modular-canary` (canary
`0.7.2-20261218…`, 2026-12-18) and `...-putnami-modular-canary-2` (canary
`0.7.2-20261219120029`, 2026-12-19). Same brief, addendum, evolution and
oracles. All four runs reached the same results (Hurl 157 / 157, E2E 92 / 0 /
48, bookmarks 22 / 22 and 2 / 2). This run used canary
`0.8.0-20261221123246-15900aa5a`. Its cut is that of the 12-19 run: four
domains, no `kernel`, the error helper in `identity`; the domains are
`domains/*` and export module factories (`identityModule()`), not instances.

### Frictions of the earlier runs

0.7.1 run (its numbering):

| 0.7.1 friction | This run |
|---|---|
| F1 `putnami init` creates a nested git repository | **Gone** ("Git repository reused") |
| F2 project graph stale after a series of `deps add` | **Gone**: `projects deps` was right after twelve `deps add` |
| F3 a library module exported as a factory gets no test database | **Gone**: all four domains export `…Module()` factories, and each test got its own migrated database on the first run |
| F4 `infra/requirements.json` does not invalidate a cached failure | **Not met** |
| F5 sibling `require()`: the error named the wrong fix | **Message fixed, need still there**: the error now names `composeModules`; logged here as F2 because public still stops at the parent |
| F6 `exists()` ignores non-key columns; `save()` hides the database error | **Not met** |
| F7 a second `.inject()` replaces a preset's | **Not met** (no presets) |
| F8 a root provider cannot depend on a module's public provider | **Not met**; the seed plugin resolves services through `app.context`, as `plugins.md` now documents |
| F10 a scoped provider in a module resolves in the root | **Not met** |
| F12 file outside the workspace: ignored option, silent 404 | **Not tried**: the theme files were copied into `apps/conduit/public/` |
| F13 `<Style href>` renders `<style href>` | **Gone** |
| F14 where to widen the page CSP | **Still there, no turn lost**: the default policy still blocks the theme's CDN and external avatars; `web/doc/configuration.md` shows `react({ securityHeaders })`, which I applied before any test failed |
| F15 running the shared Playwright suite | **Still there in part**: `NODE_PATH` and `@playwright/test` as a dev dependency, and the config inside a project is type-checked (F5) |
| F16 nothing stops a deep import into another domain | **Gone**: `putnami validate` and the type check refuse it; the gap moved to tables (F6) |
| F17 `--impacted` blind in a workspace nested in the repository | **Gone**: `--baseline HEAD` selected exactly `conduit` and `bookmarks` |
| E2 regenerated `http-routes.json` fails the build | **Gone** (a warning) |
| E3 `serve` restarts on Playwright's files | **Still there** (F4 here), the costliest friction of this run: one 10-minute E2E run lost |

12-18 canary run (its numbering):

| Canary friction | This run |
|---|---|
| F1 the init channel does not reach the package catalog | **Gone** |
| F2 completions warning on `upgrade` | **Gone** |
| F3 `context pack` does not list the `AI.md` paths | **Gone**: it lists the four, with token estimates |
| F4 `declared_edge` warnings until imports exist | **Still there** (F1 here): 13 warning lines on one command |
| F5 no HS256 signer | **Gone**: `signHmacJwt` and `verifyHmacJwt` |
| F6 theme files outside the nested workspace | **Not tried** (copied) |
| F7 `redirect()` throws | **Not met** (`throw redirect()` in loaders, `return redirect()` in actions) |
| F8 default CSP blocks the icons | **Avoided** (see F14 above) |
| F9 the executable's path is not printed | **Gone**: the build prints the path and where to start it |
| F10 the test type-check reads `playwright.config.ts` | **Still there** (F5 here) |
| F11 `lint` rewrites files | **Still there, not logged**: "lint --fix rewrote 8 files"; the copied theme was left alone |
| F12 no rule on allowed edges | **Improved**: `validate` holds imports; edge rules not tried |
| E1 repository method named `exists` clashes | **Not met** |
| E2 `--impacted` selects everything without a trunk ref | **Still there** (E1 here): "the remote's default branch has no local ref" |
| E3 the dry run cannot predict cache hits | **Still there** (E1 here): 29 of 33 jobs `UNKNOWN`, the real run served 8 |

12-19 canary run (its numbering):

| Canary-2 friction | This run |
|---|---|
| F1 `provideRepository()` cannot make a repository private | **Gone**: `provideRepository(T, { visibility: 'private' })`, documented in `AI.md` |
| F2 no exported HS256 verifier | **Gone**: `verifyHmacJwt` |
| F3 `options.generate.assets` refuses a file outside the workspace | **Not tried** |
| F4 no documented way for a plugin to resolve a provider at start | **Gone**: `plugins.md` shows the seed plugin, which I used as is |
| F5 the default CSP blocks the theme silently | **Still there, avoided** from the docs |
| E1 on a feature branch, `--impacted` selects every project | **Still there** (E1 here) |
| F6 the executable's path is not printed | **Gone** |

New in this run: F3 (a domain's test database lacks the tables of the
domains it requires; the 12-19 run avoided it with a fake `ArticleService`),
F6 (tables are not covered by the boundaries) and E2 (a domain's test
assembles the whole chain of required modules by hand). F2 is the 0.7.1 F5
with the right message; F4 is the 0.7.1 E3; F5 is the 12-18 F10.

| Count | 0.7.1 | Canary 12-18 | Canary 12-19 | Canary 12-21 (this run) |
|---|---|---|---|---|
| Friction entries, brief | 15 (+2 withdrawn) | 12 | 6 | 6 |
| Friction entries, evolution | 2 (+1 withdrawn) | 3 | 1 | 2 |
| Turns lost, as logged (brief) | ~39 | ~25 | ~8 | ~9 |
| Minutes lost, as logged (brief) | ~61 | ~34 | ~19 | ~18 (12 of them F4) |
| Frictions in DI and module composition | 4, ~17 min | 0 | 2, ~7 min | 2 (F2, F3), ~3 min; +1 in the evolution (E2) |

### Cost and timeline

Turns are my estimates; the session records are authoritative.

| | 0.7.1 | Canary 12-18 | Canary 12-19 | Canary 12-21 (this run) |
|---|---|---|---|---|
| Wall time, brief (start to report) | 32 min | 31 min | 30 min | 37 min (12:47:04 to 13:24) |
| First source file | +2 min | +4 min | +4 min | +5 min |
| First request / page served | +9 min | +10 min | +8 min | +10 min (placeholder home page and `/api/tags`) |
| Hurl fully green | +10 min, first run | +10 min, first run | +9 min, first run | +11 min, first run |
| First full E2E run | not recorded | +18 min, 16 failed | +16 min, 3 failed | +14 min, aborted after 10 min of watch restarts (F4); next full run +26 min, 1 failed, 1 flaky |
| E2E fully green (executable) | +29 min | +26.5 min | +21.5 min | +35 min |
| Turns, brief | 255 with the evolution (session records) | ~160 | ~125 | ~105 |
| Wall time, evolution | ~10 min | 5.3 min | 4.4 min | 5.4 min (13:24:14 to 13:29:38) |
| Turns, evolution | in the 255 | ~20 | ~15 | ~17 |
| Evolution: bookmarks Hurl / E2E green | +2 / +2 min, first run | +1.6 / +1.8 min, first run | +1.4 / +1.5 min, first run | +1.5 / +1.6 min, first run |
| Evolution: projects touched | 3 (one new; `articles` gained `byIds`) | 2 (one new) | 2 (one new) | 2 (one new); `articles` already exposed `ref`, `itemsByIds`, `onDelete` |
| Evolution: files edited or created by hand | not counted | not counted | not counted | 17 (7 in `bookmarks`, 10 in `conduit`), plus 4 CLI-written root files |
| Evolution: hand-written lines | ~450 added, 12 removed | ~364 added, 7 removed | ~365 added, 11 removed | ~316 added, 7 removed (107 domain, 80 domain test, 121 application, 8 config) |
| Evolution: what `--impacted` re-ran | missed `articles` and `comments` (F17); `--all` re-ran 65 tasks, 7 cached | `--baseline HEAD`: 2 selected, 28 ran, 5 cached | `--baseline HEAD`: 2 selected, 24 ran, 7 cached | `--baseline HEAD`: 2 selected, 23 ran, 8 cached (the `generate` steps of the four untouched domains); no other domain's suite re-ran |
| Hand-written lines, brief | ~3,390 (402 of tests) | ~3,140 (402 of tests) | ~3,300 (513 of tests) | ~2,790 (362 of tests) |

### Tests

| Project | 0.7.1 (brief → evolution) | Canary 12-18 | Canary 12-19 | Canary 12-21 (this run) |
|---|---|---|---|---|
| kernel | 2 | 2 | – | – |
| identity | 3 | 4 | 5 | 4 |
| profiles | 2 | 2 | 4 | 3 |
| articles | 3 → 4 | 5 | 6 | 5 |
| comments | 2 | 3 | 4 | 3 |
| bookmarks | – → 2 | – → 2 | – → 4 | – → 3 |
| conduit | 6 | 9 → 10 | 8 | 6 |
| Total | 18 → 21 | 25 → 28 | 27 → 31 | 21 → 24 |
| Hurl | 157 / 157; bookmarks 22 / 22 | same | same | same |
| E2E `ssr` | 92 / 0 / 48; bookmarks 2 / 2 | same | same | same |

### Reading

- The setup and the module story are now smooth. Nothing in this run's
  domain layer cost more than two turns: private repositories, factory
  modules with their own test databases, a start plugin that seeds through
  the services, HS256 signing and verifying, and import boundaries all worked
  as documented, on the first try. The composition error carries its own fix.
  Every 12-19 friction of the framework itself is gone; its CSP default and
  its `--impacted` baseline remain.
- What remains sits where the workspace meets tools it does not own: the
  serve watcher and Playwright's output (F4, the costliest, and a repeat of
  0.7.1's E3), the type check and a Playwright config (F5), `--impacted` on a
  work branch and a dry run that cannot predict the cache (E1, the third run
  in a row). Three gaps are about testing a domain in isolation: it needs
  its dependencies' modules, composed by hand (F2, E2), and their migrations
  (F3).
- The brief's wall time did not improve (37 minutes against 30 to 32), and
  the reason is visible: 10 minutes went to one E2E run that the serve
  watcher spoiled. Without it, the brief would have taken about 27 minutes,
  with Hurl green at +11 and the E2E suite green at about +25. The turn count
  kept falling (about 105 against about 125, 160 and 255), and the code got
  smaller (about 2,790 lines against 3,140 to 3,390), mostly because the
  frontend shares one view per page family (home and tag, profile and
  favorites).
- The evolution costs the same as in the two previous canary runs (about 5
  minutes, two projects, nothing broken), and `--impacted` re-ran only the two
  projects the change reached. With `--baseline HEAD` it is now right, root
  files included; without it, it still selects everything.
