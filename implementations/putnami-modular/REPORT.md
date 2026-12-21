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
