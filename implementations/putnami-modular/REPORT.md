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
# API: the Hurl files already prefix /api, so HOST is the origin (see FRICTIONS F9)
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
| First Hurl file green (all 13 at once, once Hurl 8.1 replaced 7.1) | 22:34 |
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
