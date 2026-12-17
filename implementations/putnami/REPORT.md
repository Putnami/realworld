# Report — RealWorld in Putnami TypeScript

## Results

| Check | Result |
|---|---|
| Hurl API suite (`specs/api/hurl`, unmodified, Hurl 8.0.0) | 13 / 13 files, 157 / 157 requests, against the production executable |
| Playwright E2E (`specs/e2e`, unmodified, `TEST_MODE=ssr`) | 92 passed, 0 failed, 48 skipped (by the suite itself in `ssr` mode: `error-handling` and `user-fetch-errors` whole files, and the SPA-only tests of `articles`, `auth` and `comments`), against the production executable |
| `putnami lint --projects conduit` | pass (biome; the vendored `public/` copies excluded) |
| `putnami test --projects conduit` | 7 / 7 passed on an isolated Postgres, 68% line coverage |
| `putnami build --projects conduit` (type-check) | pass |
| `putnami build --projects conduit --types --compile` | pass: one 118 MB executable, `serve.bundled-linux-x64`, served the suites above |
| `putnami lint,test,build --impacted --enforce-coverage` | 13 / 13 tasks succeeded |

Hurl 7.1.0, the version the brief names, cannot parse the current suite (F5);
the counts above are with Hurl 8.0.0. The E2E run used the base config's
local retry (1); no test needed it (no "flaky" in the report). A first run
against the development server had 1 failure, caused by the watch mode
restarting the server under the test while I edited a file.

## Timeline (UTC, 2026-12-17, container clock)

| Checkpoint | Time |
|---|---|
| Start | 22:04 |
| First source file written (`src/db/schema.ts`) | 22:07 |
| First page served (`putnami serve`, template page; the Conduit home page at 22:17) | 22:06 |
| First Hurl file green | 22:11 |
| Hurl fully green | 22:11 (first full run, 13 / 13) |
| E2E fully green (production build) | 22:26 |
| End | 22:27 |

## Learning before the first source file

| Read or ran | Size |
|---|---|
| `experiments/next-vs-putnami/BRIEF.md`, `README.md` | 7 KB |
| `putnami --help`, `putnami help init`, `putnami help --all` | 9 KB |
| `putnami init conduit --template typescript-web-database` output, workspace `AGENTS.md`, `conduit/AGENTS.md`, the template's 12 source files | 12 KB |
| `putnami context pack --task web-app --project conduit` (the `build-a-web-app.md` guide) | 15 KB |
| `AI.md` of `@putnami/application`, `@putnami/web`, `@putnami/database` | 37 KB |
| `security.md` (`.secure()`, access control), `http-server.md` (middleware, `ctx.user`), `endpoint-builder.md` (error handling, `onError`) excerpts | 12 KB |
| `.d.ts` of `authenticate()`, `AuthStrategy`, `bearerJwtStrategy`, `Principal`, `HttpServerConfig.onError` | 8 KB |
| The spec: `openapi.yml` (skimmed), the 13 Hurl files | 70 KB |

Read later, while building the frontend: the frontend docs (`templates.md`,
`routing.md`, `styles.md`), `SELECTORS.md`, the 12 E2E spec files and their
helpers (~170 KB together), and parts of `static-files.md`,
`file-based-routing.md`, `data-loading.md`, `document-management.md`, the
`cookies()` and `HttpResponse` `.d.ts` files, and the production-build skill.
No page of putnami.dev was needed beyond the project JSON schema (F3).

## Code

Hand-written, non-blank lines; generated (`schema/http-routes.json`,
`.gen/`) and vendored (`public/styles.css`, `public/default-avatar.svg`)
files excluded.

| Area | Lines | Files |
|---|---|---|
| API (routes, service and SQL, JWT, auth strategy, errors) | 736 | `src/api/**`, `src/server/{conduit,jwt,auth,errors,http}.ts` |
| Frontend (pages, loaders, actions, components, page helpers, Markdown) | 1336 | `src/app/**`, `src/components/**`, `src/lib/**`, `src/server/{web,home,editor,profile,markdown}.ts` |
| Database (migrations and seed) | 96 | `src/db/schema.ts` |
| Tests | 93 | `test/app.test.ts` |
| Config | 64 | `src/main.ts`, `playwright.config.ts`, `tsconfig.json`, `conf/.env.yaml` |

Command, from `implementations/putnami/conduit` (one area shown):

```bash
cat $(find src/api -name '*.ts') src/server/{http,errors,jwt,auth,conduit}.ts | grep -v '^\s*$' | wc -l
```

## Architecture

One Putnami application (`src/main.ts`) serves everything on one port:
`api({ prefix: '/api' })` mounts the file-based REST routes of `src/api/`,
`react()` the server-rendered pages of `src/app/`, `staticFiles()` the theme
and the default avatar. One service module (`src/server/conduit.ts`) holds the
queries (raw SQL through `database()`, since lists need joins and aggregates)
and the validation rules, and both the API routes and the page loaders and
actions call it in-process: the pages never call the API over HTTP. Errors are
one `ApiError` that the global `onError` of `http()` answers as
`{ "errors": { ... } }`. Identity is an `authenticate({ anyOf: [strategy] })`
middleware whose strategy reads `Authorization: Token|Bearer <jwt>` or the
httpOnly `conduit_session` cookie and verifies an HS256 JWT, so `ctx.user` is
set the same way for the API and the pages. Pages use plain HTML forms with
`<CsrfInput />` and one `action.ts` per page dispatching on an `intent` field,
so they work without JavaScript; only the editor's tag pills need React state,
with a server fallback for Enter without JavaScript. Migrations are inline SQL
applied at startup (`sql({ autoApply: true })`); the last one seeds `johndoe`
and three articles.

## Not finished

- Nothing the brief requires is missing.
- Milestone commits: the nested `.git` that `putnami init` created (F1) blocked
  `git add` of the folder until its removal was approved late in the run, so
  the work landed in fewer, later commits than the brief's milestones.
- Not committed: `CLAUDE.md` and `.claude/`, agent-specific copies that
  Putnami regenerates from `AGENTS.md` and `.agents/`, which are committed.
