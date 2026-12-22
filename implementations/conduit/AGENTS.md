# AGENTS.md

<!-- putnami:guidance v2 begin sha256:d1d91e872357b6b85d802246d6384d9d5c0219df800a05e844a2b9ba253c39ef -->
This is a Putnami workspace.
- Build, test, lint, install, add dependencies, and generate with `./putnamiw` when present, otherwise `putnami`. Never call npm, bun, go, pip, or cargo directly for those.
- While iterating, select the projects you changed with `--projects <a>,<b>`; unlike `--impacted`, it skips every project that depends on them. Before declaring work complete, run `putnami lint,test,build --impacted --enforce-coverage` once, when feasible.
- Discover code through the CLI, then grep: `putnami projects list|describe|owner|deps|why` for the project graph, `putnami context map|pack` to orient on the workspace or a project, and `putnami <verb> --impacted --dry-run` for what a change affects and which of its tasks the cache serves. Use grep for literal text.
- Before you write code for an app task, run `putnami context pack --task <name> --project <p>` first: one call prints the page `doc/build-a-<name>.md` of a `@putnami/*` package the project depends on, such as `web-app` of `@putnami/web` or `postgres-api` of `@putnami/database`, then the paths of its references; an unknown name lists the tasks the project's packages ship.
- To build an HTTP API with Postgres, follow `doc/build-a-postgres-api.md` of `@putnami/database` (TypeScript, published at https://putnami.dev/docs/how-to/build-a-postgres-api-in-typescript), under the `node_modules` of a project that depends on it, which `putnami deps add @putnami/database --projects <p>` makes: the template, the framework docs, the database, migrations, tests and the Docker image.
- Framework reference: a project's own `AGENTS.md` first, when it has one, then `putnami context pack --project <p>`, which prints the path of the `AI.md` of each `@putnami/*` package the project depends on, with token estimates; each package ships its guides beside it, under `doc/`. https://putnami.dev/llms.txt indexes the docs, each page as Markdown.
- Skills and agents that an extension's agent content installs under `.agents/`, `.claude/` and `.codex/` are managed by Putnami. To customize one, copy it under another name; edited managed files are preserved and reported, never overwritten.
- Read `.agents/constraints.md` when it exists.
<!-- putnami:guidance v2 end -->

## Layout

- `apps/conduit/` is the application: `src/main.ts` composes it, `src/app/` holds the pages, `src/api/` the endpoints
  under `/api`, and `src/web/`, `src/http/`, `src/lib/` and `src/components/` what they share.
- `apps/conduit/src/` holds one folder per business domain: `identity` (users, sign-in, tokens), `blocks` (who
  blocks whom), `profiles` (follows), `articles` (articles, tags, favorites, feed), `comments`, `bookmarks`,
  `notifications`, and `search` and `account` (the export of a user's data), which have no table and ask the other
  services. A service that lists what users write leaves out what `BlockService.hiddenFrom()` names. A service that
  keeps something of a user drops it in `UserService.onDelete()` and gives all of it, hidden or not, to the export in
  `exportOf()`; `find()` returns 1000 rows at most, so a complete list is read with SQL. A folder keeps its tables,
  migrations and service, with its tests in `test/<domain>/`; its `index.ts` exports its service and its types.
- `src/main.ts` registers the repositories and the services; pages and endpoints inject the services.

## Checks

- `putnami lint,test,build --all` runs the linter, the type check, the unit tests and the build.
- `putnami test --projects conduit --e2e` adds the browser suites: the shared one of `specs/e2e/`, and the specs of
  `apps/conduit/e2e/`.
- The API suites run with Hurl 8 against a server started with `putnami serve conduit --port 3100`, from the root of
  the repository: `HOST=http://127.0.0.1:3100 specs/api/run-api-tests-hurl.sh`, and the same command followed by
  `"$PWD/implementations/conduit/apps/conduit/e2e/bookmarks.hurl"` or
  `"$PWD/implementations/conduit/apps/conduit/e2e/blocks.hurl"` or
  `"$PWD/implementations/conduit/apps/conduit/e2e/notifications.hurl"` or
  `"$PWD/implementations/conduit/apps/conduit/e2e/search.hurl"` or
  `"$PWD/implementations/conduit/apps/conduit/e2e/account.hurl"`.
- Files under `specs/` are the specification: the application conforms to them, and they are never edited.
