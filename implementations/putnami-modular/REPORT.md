# Report: RealWorld (Conduit) as a Putnami modular monolith

Putnami CLI 0.7.1, `@putnami/application`, `@putnami/web`, `@putnami/database`
and `@putnami/runtime` 0.7.1, Bun 1.4.5, PostgreSQL 16 (local server, no
Docker), Hurl 8.1.0, Playwright 1.63.0.

## Results

| Check | Result |
|---|---|
| Hurl (`specs/api/hurl`, unmodified) | **13 / 13 files, 157 / 157 requests**, against `putnami serve` and against the production executable |
| Playwright E2E, `TEST_MODE=ssr` (`specs/e2e`, unmodified) | **92 passed, 0 failed, 48 skipped** (the suite skips them itself in `ssr` mode: all of `error-handling` and `user-fetch-errors`, and the SPA-only cases), against the production executable; the same result on the development server |
| `putnami lint --all` | pass (Biome, warnings treated as failures) |
| `putnami test --all` | pass: kernel 2, identity 3, profiles 2, articles 3, comments 2, conduit 6 tests; each domain on its own isolated, migrated database |
| `putnami build --all` | pass (type-check of every project) |
| Production build | `putnami build --projects conduit --types --compile` writes `.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64` (113 MB); started with `DATABASE_URL`, `PORT` and `JWT_SECRET`, it migrates, seeds and serves both suites green |

Commands (from the repository root, server on port 3000):

```bash
# API: the Hurl files already prefix /api, so HOST is the origin, as the corrected brief says
HOST=http://localhost:3000 specs/api/run-api-tests-hurl.sh
# E2E
cd implementations/putnami-modular/apps/conduit
NODE_PATH=$PWD/node_modules TEST_MODE=ssr API_BASE=http://localhost:3000/api \
  node_modules/.bin/playwright test -c playwright.config.ts
```

## Timeline (UTC, 2026-12-17)

| Milestone | Time |
|---|---|
| Start | 22:23:44 |
| First source file written (`libs/kernel/src/index.ts`) | 22:26 |
| First page served (`GET /api/tags` through `putnami serve`) | 22:33 |
| First Hurl file green (all 13 at once, with Hurl 8.1; 7.1, named by the first brief, cannot parse the suite) | 22:34 |
| Hurl fully green | 22:34 |
| First HTML page served (home) | 22:37 |
| E2E fully green (development server) | 22:47 |
| E2E and Hurl green on the production executable | 22:53 |
| End of the brief (report written) | 22:56 |

## Learning: what I read and ran before the first source file

| Source | Rough size |
|---|---|
| `putnami --help`, `putnami help init`, `putnami help --all` | 10 KB |
| Workspace `AGENTS.md` and `apps/conduit/AGENTS.md` written by `putnami init` | 4 KB |
| The `typescript-web-database` template's files (main, items table, page, loader, action, test, conf, infra) | 380 lines |
| `putnami context pack --task web-app --project conduit` (= `@putnami/web` `doc/build-a-web-app.md`) | 15 KB |
| `AI.md` of `@putnami/application`, `@putnami/runtime`, `@putnami/database`, `@putnami/web` | 43 KB (about 11k tokens) |
| `@putnami/runtime` `doc/dependency-injection.md` | 17 KB |
| `https://putnami.dev/llms.txt` (index) | 12 KB |
| putnami.dev how-tos "Share code between projects" and "Structure business logic with DI" | 8 KB |
| putnami.dev "Auth" page and `@putnami/application` `doc/security.md` (to find how to plug a self-issued JWT: I did not use `oAuth2()`) | 18 KB, partly |
| `@putnami/database` `doc/migrations.md` and `doc/advanced-queries.md` (excerpts), `repository-di.d.ts`, `@putnami/application` `doc/plugins.md` (module composition) | 15 KB |
| Commands: `putnami init`, `putnami projects create` (5), `putnami deps add` (about 20), `putnami projects sync`, `putnami help projects create / deps / deps add` | |

Later, while building, I also read `doc/test-database.md`, `doc/testing.md`,
`doc/static-files.md`, `doc/forms-and-actions.md`, `doc/file-based-routing.md`,
`doc/document-management.md`, the `putnami-test-with-database` and
`putnami-build-for-production` skills, and grepped `llms-full.txt` for the
asset-copy option (see FRICTIONS F12).

## Code

Hand-written, non-blank lines (generated `.gen/`, `schema/http-routes.json`,
`infra/requirements.json`, lockfiles and the agent skills excluded), counted
with `cat <files> | grep -cv '^\s*$'`:

| Area | Lines |
|---|---|
| Domain libraries, services (`libs/*/src`, without `tables.ts`) | 645 |
| Database: tables, migrations, repositories (`libs/*/src/tables.ts`) | 366 |
| API: 19 route files, error preset, presenters, session (`apps/conduit/src/api`, `lib/{api,present,session}.ts`) | 309 |
| Frontend: pages, loaders, actions, components, page helpers, markdown (`src/app`, `src/ui`, the rest of `src/lib`) | 1352 |
| Application composition and demo seed (`main.ts`, `serve.ts`, `lib/seed.ts`) | 117 |
| Tests (`libs/*/test`, `apps/conduit/test`) | 402 |
| Config (`package.json`, `putnami.json`, `tsconfig.json` of the projects, `playwright.config.ts`) | 201 |

## Architecture

```
putnami projects deps <project>
  conduit  -> articles, comments, identity, kernel, profiles
  comments -> articles, identity*, kernel, profiles
  articles -> identity*, kernel, profiles
  profiles -> identity, kernel
  identity -> kernel
  kernel   -> (none)
  * used by the project's tests only, to register users
```

- **kernel**: the `DomainError` every domain throws (status and RealWorld error
  map), pagination and date helpers. No tables. A shared kernel avoids each
  domain inventing its own error type, and lets the application map them to
  HTTP in one place.
- **identity**: `users`, registration, login, password hashing (Bun argon2id),
  HS256 JWT signing and checking. Public: `IdentityService`. Private:
  `UserRepository`, `PasswordHasher`, `TokenService`.
- **profiles**: `follows`; profiles are users seen by someone. Public:
  `ProfileService`; it reads users only through `IdentityService`.
- **articles**: `articles`, `article_tags`, `favorites` (foreign keys only
  inside the domain), lists, filters and the feed. Public: `ArticleService`
  and `ArticleEvents`; authors come from `ProfileService`.
- **comments**: `comments`. Public: `CommentService`. It finds articles by slug
  through `ArticleService` and deletes the comments of a deleted article by
  subscribing to `ArticleEvents`, so the articles domain knows nothing about
  comments and no table is shared.
- **conduit** (the application): composes the four domain modules and a small
  `session` module with `composeModules()`, serves `src/api` under `/api` and
  the pages of `src/app`, copies the theme and the default avatar from
  `assets/` at build time, and seeds `johndoe` and `janedoe` through the
  domain services at startup. The API routes and the page loaders and actions
  inject the same domain services; no page calls the API over HTTP, and every
  business rule (validation, ownership, slugs, normalisation of empty bio and
  image) lives in a domain service.

Each domain is a Putnami library exporting a `module()` built at module level:
its migrations (`sqlSourceInline`, one namespace per domain) go with it, its
repositories are provided `visibility: 'private'`, its services `'public'`, and
it declares what it needs from others with `.require(...)`. The frontend is
server-rendered with plain HTML forms (`<form method="post">` with
`<CsrfInput />`) posting to page actions, so every flow works without
JavaScript; the editor's tag field is the one hydrated widget, with a no-JS
fallback. Authentication is a JWT in the `Authorization: Token` header for the
API and in an `HttpOnly` cookie for the pages, both read by one `Session`
service.

Boundaries: an undeclared project import fails the type-check (each project
sees only its own dependencies); `"exports": { ".": "./src/index.ts" }` in each
library's `package.json` makes a deep import such as `articles/src/tables` fail
too; `visibility: 'private'` keeps repositories out of the other modules'
reach. The workspace has no rule language for allowed edges (FRICTIONS F16).

### What the modular structure cost and gave

Cost, compared with one project:

- 6 projects to create and wire: about 25 `putnami deps add` calls, one stale
  graph (F2), and a test database that a library only gets when it exports a
  module instance, not a factory (F3).
- Composition rules that a single project never meets: sibling modules need
  `composeModules()` (F5), a root provider cannot depend on a module's public
  service (F8), and a scoped provider declared in a module failed at request
  time (F10). About 25 minutes of the run, a third of the time to green, went
  to these and to the test setup of the libraries.
- Each domain's tests compose their dependencies' modules (comments needs
  identity, profiles and articles), and a cross-domain cascade needs an event
  instead of a foreign key.

Gain:

- The graph is explicit and checked: `putnami projects deps` shows it, and an
  import outside it fails the build. `--impacted` should follow it, but in this
  layout (a workspace in a subfolder of the repository) it sees no tracked
  change (F17); selecting `--projects` from `projects deps --dependents` works.
- Each domain is tested alone, on its own migrated database, in under a
  second, and its cache entry survives a change in another domain that it does
  not depend on: after an edit of `libs/comments/src/index.ts`,
  `putnami test --all` re-ran `comments` and `conduit` and served `kernel`,
  `identity`, `profiles` and `articles` from the cache.
- The public surface of each domain is a handful of services; the application
  is a thin layer of routes and pages over them.

## What I could not finish

- `window.__conduit_debug__` and the `jwtToken` localStorage key of
  `SELECTORS.md` are not implemented: in `ssr` mode the token is an `HttpOnly`
  cookie, and every test that reads them is skipped by the suite in this mode.
- The Ionicons and Google Fonts stylesheets of the templates are linked and
  allowed by the CSP, but whether they load depends on the network.

## Evolution: article bookmarks

### Timeline (UTC, 2026-12-17)

| Milestone | Time |
|---|---|
| Start of the task (read `EVOLUTION.md`, the Hurl file and the spec) | 22:55:20 |
| First file edited (`putnami projects create bookmarks`, then `libs/articles/src/tables.ts`) | 22:55:34 |
| Domain tests green (`articles`, `bookmarks`) | 22:56 |
| Hurl bookmarks green (22 requests, first run) | 22:57 |
| Bookmarks E2E green (2 / 2, first run) | 22:57 |
| All suites green again (Hurl 13 / 13, E2E 92 passed with no flaky test, lint, test, build) | 23:05 |

### Where the change went

A new domain library, `bookmarks`, like `comments`: it owns its table and
reaches articles only through their public services. The articles domain
gained one public method, `ArticleService.byIds()`, so that another domain can
show its own list of articles in the RealWorld list shape; deletion goes
through the existing `ArticleEvents`. The article object and the articles
tables are unchanged.

| Project / folder | File | Lines (+/-) |
|---|---|---|
| `libs/bookmarks` (new) | `src/tables.ts` (table, migration, repository) | +77 |
| | `src/bookmarks.service.ts` | +43 |
| | `src/index.ts` (module) | +15 |
| | `test/bookmarks.test.ts` | +80 |
| | `package.json`, `putnami.json`, `tsconfig.json`, `README.md` (template), `infra/requirements.json` (generated) | +54 |
| `libs/articles` | `src/tables.ts` (`byIds` query) | +13 |
| | `src/articles.service.ts` (`byIds`) | +17 |
| | `test/articles.test.ts` | +16 |
| `apps/conduit` API | `src/api/articles/[slug]/bookmark/post.ts`, `delete.ts`, `src/api/user/bookmarks/get.ts` | +43 |
| `apps/conduit` pages | `src/app/bookmarks/{loader,action,page}` | +64 |
| | `src/app/article/[slug]/{loader,action,page}` | +31 / -6 |
| | `src/ui/BookmarkButton.tsx` (new), `Shell.tsx` (nav link), `ArticleList.tsx` (empty-state class) | +28 / -2 |
| | `src/main.ts` (compose the module) | +2 / -1 |
| `apps/conduit` config | `playwright.evolution.config.ts` (new), `playwright.config.ts` (artifact folders, E3), `tsconfig.json`, `package.json` | +24 / -3 |
| Workspace | `putnami.workspace.json`, `package.json`, `bun.lock` (written by the CLI), `schema/http-routes.json` (generated) | +90 |

Hand-written: about 450 lines added, 12 removed, in 3 projects (one new).
Run commands: E2E with `NODE_PATH=$PWD/node_modules TEST_MODE=ssr
API_BASE=http://localhost:3000/api node_modules/.bin/playwright test -c
playwright.evolution.config.ts` from `apps/conduit`, Hurl with `hurl --test
--variable host=http://localhost:3000 --variable uid=$(date +%s)
experiments/next-vs-putnami/evolution/bookmarks.hurl`.

### What the tooling re-ran

`putnami lint,test,build --impacted --dry-run`, before the commit:

```
putnami: --impacted could not compute the change set (resolve git baseline: no explicit
baseline, origin/HEAD, origin/main, origin/master, local main/master, or usable upstream
tracking ref was found ...) — selecting EVERY project.
  78 jobs · 226 edges · 7 projects
  cache: 66 unknown until an upstream task runs · 12 no cache
  by command: build 23, lint 14, test 41
```

With an explicit baseline, `putnami lint,test,build --impacted --baseline HEAD --dry-run`:

```
  --impacted: diffs against HEAD at 10a714f (from --baseline).
  35 jobs · 108 edges · 7 projects (2 selected · 5 dependency builds)
  selected: conduit (lint, test, build), bookmarks (lint, test, build);
  articles, comments, identity, kernel, profiles: generate steps only
```

It selected `conduit` and `bookmarks`, which hold new untracked files, but not
`articles`, whose tracked files changed, nor `comments`, which depends on
`articles` (F17). I verified with the whole workspace instead.

The real run, `putnami lint,test,build --all`, re-ran every task: `65
succeeded, 7 cached`. Adding a project and a dependency rewrites the root
`package.json`, `bun.lock` and `putnami.workspace.json`, which are inputs of
every project, so even `kernel` and `identity`, untouched, ran again. The run
after that (only `playwright.config.ts` changed) re-ran the 18 tasks of
`conduit` and served 50 from the cache.

Commands and durations: domain tests `putnami test --projects articles,bookmarks`
(about 2 s); `putnami lint,build --projects conduit` (2.3 s, with the
`http-routes.json` refresh of E2); `putnami lint,test,build --all` (7.4 s cold,
2.4 s warm); Hurl suite 2.5 s, bookmarks Hurl 0.3 s; E2E suite 2.5 min,
bookmarks E2E 3.5 s.

### Existing tests that broke

None of the existing unit, Hurl or E2E tests failed because of the change.
One E2E run reported two flaky tests (register, then `waitForURL('/')`): the
development server restarted six times during the run because Playwright wrote
its artifacts under `apps/conduit/` (E3). With the artifacts moved under
`.putnami/e2e/`, the full suite ran green with no restart: 92 passed, 0 failed,
0 flaky, 48 skipped.

### Results after the change

| Check | Result |
|---|---|
| `bookmarks.hurl` | 1 / 1 file, 22 / 22 requests |
| `bookmarks.spec.ts` (`playwright.evolution.config.ts`) | 2 / 2 passed |
| Hurl suite | 13 / 13 files, 157 / 157 requests |
| E2E suite, `ssr` | 92 passed, 0 failed, 48 skipped |
| `putnami lint,test,build --all` | green; bookmarks 2 tests, articles 4 |
| Production build | `putnami build --projects conduit --types --compile` |

### What the modular structure did for the change

The graph after the change (`putnami projects deps`): `bookmarks -> articles,
identity*, kernel, profiles*` (`*` for its tests), and `conduit` now also
depends on `bookmarks`. The feature was a new module, one public method on
`articles` and a thin layer in the application; no other domain was edited,
and the cascade on article deletion needed no change in `articles` thanks to
`ArticleEvents`. The cost was the project setup again (create, eight `deps
add`, the `exports` field, `infra/requirements.json` generated by the first
test run), and a full re-run of every project's tasks because the workspace
manifests changed.
