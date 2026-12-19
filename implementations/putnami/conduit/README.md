# conduit

A React web application with server-side rendering and Postgres tables,
organized by domain, created from Putnami's `typescript-web-database` template.

## Commands

Inside a Putnami workspace:

```bash
putnami serve conduit            # run it with its database, reloading on change
putnami test --projects conduit  # run its tests on an isolated database
putnami lint,test,build conduit  # check it the way CI does
```

The address a test runner takes is in
`node_modules/@putnami/web/doc/build-a-web-app.md#reach-the-app-from-a-test`.

`putnami serve` and `putnami test` start a throwaway PostgreSQL, in Docker or
from a local install, for the database `infra/requirements.json` declares. To
run the tests on a PostgreSQL server you already run, name it:

```bash
PUTNAMI_TEST_PG_URL=postgres://postgres:postgres@localhost:5432/postgres putnami test --projects conduit
```

Outside a Putnami workspace, `DATABASE_URL` names the server:

```bash
bun install                 # install it
DATABASE_URL=<url> bun dev  # serve it, restarting on a change under src/
DATABASE_URL=<url> bun test # run its tests, each suite on its own database
bun run typecheck           # type-check it: Bun runs a type error, tsc reports it
bun run build               # type-check it, then build it
```

## Layout

The RealWorld "Conduit" application, API and server-rendered frontend, in one
application. Business code is kept by domain; `src/app/` and `src/api/` only
hold routes.

| Folder | Holds |
|---|---|
| `src/users/`, `src/articles/`, `src/comments/` | Each domain's table, migration and repository (`*.table.ts`), its service with the validation rules (`*.service.ts`), and the queries its pages share (`*.query.ts`, `editor.form.ts`) |
| `src/auth/` | JWT signing and verification, the session-cookie strategy, the current-user helpers |
| `src/lib/` | The RealWorld error type and the Markdown renderer |
| `src/seed/` | The demo seed (`johndoe` and three articles), a versioned migration |
| `src/api/` | The REST routes under `/api`, thin wrappers around the services |
| `src/app/` | The pages: one `loader.ts`, `action.ts` and `page.tsx` per route |
| `src/ui/` | The React components the pages share |
| `public/` | The shared theme `styles.css` and `default-avatar.svg`, copied from the repository's `assets/`, and `app.css` |

## RealWorld suites

From the workspace root (`implementations/putnami/`), with the app on port 3000
(`putnami serve conduit --port 3000`, or the production executable):

```bash
HOST=http://localhost:3000 ../../specs/api/run-api-tests-hurl.sh
NODE_PATH=$PWD/conduit/node_modules TEST_MODE=ssr API_BASE=http://localhost:3000/api \
  node conduit/node_modules/@playwright/test/cli.js test
```

Production executable, started from this folder so it finds `public/`:

```bash
putnami build --projects conduit --types --compile
NODE_ENV=production PORT=3000 JWT_SECRET=<secret> DATABASE_URL='postgres://user@host:5432/conduit?sslmode=disable' \
  ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64
```
