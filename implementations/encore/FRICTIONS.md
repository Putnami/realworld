# Frictions: RealWorld on Encore (v2.0.6, TypeScript)

## F1: The current Encore is a different product from the Encore.ts most docs and examples describe
- When: 16:28 UTC (turn ~8)
- Category: doc
- What happened: the install script installs Encore v2.0.6. v2 is a "Cloud SDK" that orchestrates infrastructure around your own HTTP framework (`@encore.dev/sdk`, `encore.app.json`, `encore.service.json`, gateways with `expose` rules). The Encore.ts v1 API I expected (`encore.dev/api`, `api.raw`, `api.static`, `encore.app`) is explicitly refused by the generated agent rules ("Do not ... copy v1 code from old examples"). `encore app new` without a terminal silently creates an empty app with no language chosen; the next step is `encore service new`, which needs `--template` without a terminal.
- Cost: ~4 turns, ~3 min (reading `--help` of `app`, `service new`, then the generated agent rules file).
- Workaround: `encore app new encore --llm-rules claudecode`, then `encore service new conduit --template typescript-url-shortener` (Bun.serve + Postgres), and read the generated `.claude/CLAUDE.md`.
- Suggested fix: say in the install output which major version was installed and link a v2 TypeScript quick start; let `encore app new` take `--lang` and print the template list when there is no terminal.

## F2: Using an existing PostgreSQL (no Docker) is undocumented; the setting keys had to be found in the binary
- When: 16:29 UTC (turn ~14)
- Category: doc
- What happened: the environment has PostgreSQL 16 and no Docker. `encore settings list --user` prints nothing (only set keys are shown), there is no list of available settings, and neither `encore postgres --help` nor the 57 KB agent rules mention how to point Encore at an existing server. `encore component list` offers a bundled Postgres 19 (28 MB download), which is not the PostgreSQL 16 the brief asks for. I ran `strings` on the `encore` binary and found the driver keys (`postgres.default-driver`, `postgres.driver.<name>.type` = `native` / `docker` / `external`) and then the error `[postgres.driver.pg16] has type "external" but no host is set`, which gave the next key.
- Cost: ~6 turns, ~5 min.
- Workaround:
  ```
  encore settings set --user postgres.driver.pg16.type external
  encore settings set --user postgres.driver.pg16.host localhost
  encore settings set --user postgres.default-driver pg16
  ```
  Encore then reaches the local server as `postgres` (trust auth on localhost) through its own proxy (`127.0.0.1:9501`).
- Suggested fix: document the `external` driver and all its keys (host, port, user, password, ...) on the local development page; make `encore settings list` show every known key with its default; mention the option in the "no container runtime" error.

## F3: A read-only looking `encore postgres` command created and migrated the database, leaving it dirty later
- When: 16:37 UTC (turn ~60)
- Category: tooling
- What happened: while probing the Postgres driver (F2) I ran `encore postgres query --database conduit "select ..."` when the service still had the template's `1_create_tables.up.sql`. The command silently created `conduit-encore-run` and applied that migration. After I replaced the template migration with my own `1_create_schema.up.sql` and `2_seed_demo_users.up.sql`, `encore run` saw version 1 as applied, ran only migration 2 and failed: `migrating database "conduit-encore-run" failed: ... ERROR: relation "users" does not exist`, leaving `schema_migrations` at version 2, dirty. Every request then failed with `DatabaseError: FATAL: connection rejected: internal error (SQLSTATE XX000)`, which does not point at the migration failure; the cause was only in `encore logs`.
- Cost: 3 turns, ~2 min.
- Workaround: `encore postgres reset --all`.
- Suggested fix: say in `postgres query` / `conn-uri` output that they provision and migrate the database; detect that an applied migration file changed (checksum) and say so; return a request-time error that names the failed migration instead of "connection rejected: internal error".

## F4: The gateway is only reachable as `web.localhost:4000`, which Node and glibc do not resolve
- When: 16:38 UTC (turn ~62)
- Category: convention
- What happened: `encore run` serves every component on one app port by name: `http://web.localhost:4000` (host form) or `http://localhost:4000/web/` (path form). `http://localhost:4000/` is Encore's own index page. The RealWorld suites need the app at the root of an origin (`HOST=http://<host>` plus `/api/...`, and E2E links such as `href="/login"`), so only the host form works. curl (Hurl) and Chromium resolve `*.localhost` themselves, but `getent hosts web.localhost` fails here, so Node's resolver (used by Playwright's `request` fixture for API setup calls) may not.
- Cost: 1 turn so far.
- Workaround: use `http://web.localhost:4000` as the base URL (see F5 for the E2E side).
- Suggested fix: a setting or flag to serve one gateway at the root of the app port (`encore run --gateway web`), or a dedicated port per gateway.

## F5: The shared E2E suite cannot resolve `@playwright/test` from an implementation folder
- When: 16:41 UTC (turn ~72)
- Category: spec
- What happened: with `testDir: "../../specs/e2e"` and `@playwright/test` installed in `implementations/encore/node_modules`, loading the config fails: `Error: Cannot find module '@playwright/test'` from `specs/e2e/playwright.base.ts`, because Node resolves imports from the importing file's directory and there is no `node_modules` above `specs/e2e`. Separately, the test runner's own API calls (`API_BASE`) go through Node, which cannot resolve `web.localhost` (F4).
- Cost: 2 turns, ~2 min.
- Workaround: `NODE_PATH=$PWD/node_modules playwright test` (the `e2e` script); `API_BASE=http://localhost:4000/web/api` (the path form of the same gateway) while the browser uses `http://web.localhost:4000`.
- Suggested fix: the spec hub could document `NODE_PATH` (or ship a `package.json` in `specs/e2e`) for implementations that use it as an outside `testDir`.

## F6: The release bundle carries only JavaScript; static files must be compiled into code
- When: 16:46 UTC (turn ~95)
- Category: missing-feature
- What happened: `encore build dist` writes `dist/release/conduit/encore.main.mjs` and `node_modules`, nothing else, so a `public/` folder read with `Bun.file(new URL("./public/...", import.meta.url))` works under `encore run` and is missing in the release. Importing the CSS as text (`import styles from "./public/styles.css" with { type: "text" }`, which Bun supports) fails the build: `rolldown failed to bundle: ... "Bundling CSS is no longer supported (experimental support has been removed)"`. The service schema has `build.before` / `build.after` hooks but no "include these files" option, and the agent rules do not say how a server-rendered service ships static assets (a static `encore.frontend.json` frontend is the only asset story).
- Cost: 3 turns, ~3 min.
- Workaround: `scripts/sync-assets.ts` generates `assets.gen.ts` (the theme and avatar as string constants) from `assets/`; it runs in the `start`, `test` and `typecheck` scripts and as the service's `build.before` hook.
- Suggested fix: a `build.include` (or `assets`) list of files copied next to the bundle, or support for `with { type: "text" }` / `?raw` imports in the bundler.

## F7: Running the production build without Docker took reverse engineering
- When: 16:47 UTC (turn ~100)
- Category: doc
- What happened: `encore build dist` produces a bundle but no instructions to run it. `encore build infracfg dist/metadata` exits 0 and prints nothing (it needs metadata from `encore build oci --native`, which records images; dist metadata has none). The OCI image starts `/encore/bin/supervisor`, which reads `/encore/container.pb` with absolute `/app` and `/encore` paths. The environment variables the runtime reads (`ENCORE_RUNTIME_LIB`, `ENCORE_INFRA_CONFIG_PATH`, `ENCORE_LISTEN_ADDR`) are in the image's container spec and in the binary's strings, not in the CLI help. The generated infra config leaves databases out ("left for you to configure") and migrations are written to `dist/metadata/migrations/` for the deployer to apply.
- Cost: ~9 turns, ~4 min.
- Workaround: `prod/run.sh`: `encore build dist --metadata-out`, apply the migrations with `psql`, then `bun encore.main.mjs` with `ENCORE_RUNTIME_LIB=$(encore component path runtime/ts)/encore-runtime.node`, `ENCORE_INFRA_CONFIG_PATH=prod/infra.config.json` (generated by `infracfg` from an `oci --native` build, plus `sql_servers` and `secrets`) and `ENCORE_LISTEN_ADDR`. The process serves pages and API at the root of `localhost:8080`, and both suites pass against it.
- Suggested fix: make `infracfg` fail loudly on metadata without images; document a "run a release folder directly" recipe with its environment variables; add an `encore migrate`-style command for self-hosted databases.

## F8: No linter in the framework or the template
- When: 16:48 UTC (turn ~104)
- Category: missing-feature
- What happened: the brief asks for the framework's own lint. Encore ships `tsc --noEmit` as the template's `typecheck` script, `encore check` (HTTP smoke checks on a fresh instance) and `encore policy check` (CEL policies; "the app declares no policies"), but no linter or lint configuration.
- Cost: 1 turn.
- Workaround: count `bun run typecheck` (strict tsc), `encore policy check` and `encore check < checks.txt` as the framework's static and smoke checks.
- Suggested fix: ship a lint config (ESLint or Biome) in the TypeScript templates, or say that none is provided. Note also that `encore check`'s "fresh app instance" used the same local database as `encore run` (it listed tags created by the running E2E suite).
