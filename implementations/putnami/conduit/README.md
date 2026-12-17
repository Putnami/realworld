# conduit

The RealWorld "Conduit" application, API and server-rendered frontend in one
Putnami TypeScript application: `@putnami/application` serves the REST API under
`/api`, `@putnami/web` renders the pages, `@putnami/database` holds the data in
PostgreSQL with versioned migrations.

## Layout

| Path | Contents |
|---|---|
| `src/main.ts` | The application: HTTP server, JWT identity resolver, error mapping, SQL plugin, API and pages |
| `src/db/schema.ts` | The migrations: users, follows, articles, tags, favorites, comments, and the `johndoe` seed |
| `src/server/` | Server-only code: queries and rules (`conduit.ts`), JWT, auth strategy, Markdown, page helpers |
| `src/api/` | The REST API of `specs/api/openapi.yml`, one file per route and method |
| `src/app/` | The pages, their loaders and their form actions |
| `src/components/`, `src/lib/` | Components and pure helpers the pages share |
| `public/` | Vendored copies of the shared theme (`styles.css`) and the default avatar |
| `playwright.config.ts` | Runs the shared E2E suite of `specs/e2e` against a running server |

Authentication: the API takes `Authorization: Token <jwt>` (HS256, signed with
`JWT_SECRET`); the pages keep the same token in the httpOnly cookie
`conduit_session`. Every form is a plain HTML form with a CSRF token, so the
pages work without JavaScript; the editor's tag pills use React state.

## Commands

```bash
putnami serve conduit                            # develop, with a throwaway database
putnami lint,test,build --projects conduit       # lint, unit tests, type-check
putnami build --projects conduit --types --compile   # the production executable
```

Start the production executable from this directory:

```bash
NODE_ENV=production PORT=3000 JWT_SECRET=<secret> \
  DATABASE_URL='postgres://postgres@localhost:5432/conduit?sslmode=disable' \
  ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64
```

Run the RealWorld suites against it:

```bash
HOST=http://localhost:3000 ../../../specs/api/run-api-tests-hurl.sh
NODE_PATH=$PWD/node_modules TEST_MODE=ssr API_BASE=http://localhost:3000/api \
  ./node_modules/.bin/playwright test --trace off
```
