# Frictions

## F1: `putnami init` creates a nested git repository inside an existing one
- When: 2026-12-17 22:24 UTC (turn ~4)
- Category: tooling
- What happened: `putnami init --project conduit --template typescript-web-database --project-path apps/conduit`, run in `implementations/putnami-modular/` of an existing git repository, created `implementations/putnami-modular/.git` (branch `master`, no commit). The outer repository would then see the workspace as an embedded repository / submodule instead of plain files.
- Cost: 1 turn, 1 minute
- Workaround: `rm -rf implementations/putnami-modular/.git`.
- Suggested fix: detect an enclosing git work tree (`git rev-parse --show-toplevel`) and skip `git init` there, or ask / offer `--no-git`.

## F2: the project graph is stale after a series of `putnami deps add`
- When: 2026-12-17 22:25 UTC (turn ~30)
- Category: tooling
- What happened: after nine `putnami deps add <lib> --projects <p>` calls in a row, `apps/conduit/package.json` listed `comments: workspace:*`, but `putnami projects deps conduit` and `putnami projects describe conduit` showed only `articles, identity, profiles`. The last `deps add` printed `Dependencies edited` without the `Workspace index refreshed` line the others printed.
- Cost: 1 turn, 2 minutes
- Workaround: `putnami projects sync`, after which the edge appears.
- Suggested fix: `deps add` should always refresh the workspace index after editing a manifest that adds a workspace edge, or `projects deps` should notice that a manifest is newer than the index.

## F3: a library module exported as a factory gets no test database, and the error points elsewhere
- When: 2026-12-17 22:29 UTC (turn ~45)
- Category: error-message
- What happened: the `identity` library exported `export const identityModule = () => module('identity').use(identityMigrations)...`, a factory so that each application builds its own instance. `putnami test --projects identity` failed with `DATABASE_TEST_BINDINGS: no test database binding: declare the database in infra/requirements.json so putnami test injects DATABASE_TEST_BINDINGS`. Writing `infra/requirements.json` by hand (a copy of the application's) changed nothing. The cause, documented only in `@putnami/database` `doc/test-database.md` ("In a library that owns tables and migrations") and in the `putnami-test-with-database` skill, is that the generate step reads only `Module` values the entry point builds at module level: a factory "is not called".
- Cost: 5 turns, 5 minutes
- Workaround: export the module built at module level, `export const identityModule = module('identity')...`; the generate step then writes `infra/requirements.json` itself.
- Suggested fix: when a library's entry point exports a function returning a `Module` (or the test calls `provision()` with no binding), the error should say "export the module instance, not a factory"; or call zero-argument factories during generation.

## F4: adding `infra/requirements.json` does not invalidate a cached test failure
- When: 2026-12-17 22:28 UTC (turn ~42)
- Category: tooling
- What happened: after a failure about the missing test database binding, I added `libs/identity/infra/requirements.json`. `putnami test --projects identity` replayed the failure: `(replayed — inputs unchanged since 22:28 (2s ago), attempt 2) ... Nothing changed since the last failure`. The file the error message told me to add is not an input of the task whose failure it explains.
- Cost: 1 turn, 1 minute
- Workaround: `--retry-failed`.
- Suggested fix: make `infra/requirements.json` an input of the `test` task (it decides whether a database is provisioned), or at least of the replay check.

## F5: a module's `require()` is not satisfied by a sibling module's public provider; the fix the error names is the wrong one
- When: 2026-12-17 22:29 UTC (turn ~50)
- Category: error-message
- What happened: `application().use(identityModule).use(profilesModule)`, where `identityModule` provides `IdentityService` with `visibility: 'public'` and `profilesModule` declares `.require(IdentityService)`, failed at start: `Module 'profiles' requires IdentityService but it is not available in the parent container. Fix: add .provide(IdentityService) to your application before .use(profiles)`. "Public" means visible to the parent, not to siblings; following the suggested fix would register a second `IdentityService` outside its module, bypassing its private repository. The right tool, `composeModules([identityModule, profilesModule])`, is mentioned once in `AI.md` and in `doc/plugins.md`, not in the error.
- Cost: 2 turns, 3 minutes
- Workaround: compose the domain modules with `composeModules([...])` in the application and in each domain's tests.
- Suggested fix: when the missing token is provided publicly by a sibling module, the error should say so and name `composeModules()`; the modular-monolith case deserves a how-to page ("compose domain modules").

## F6: `Repository.exists()` ignores non-key columns, and `save()` hides the database error
- When: 2026-12-17 22:30 UTC (turn ~56)
- Category: error-message
- What happened: to make slugs unique I checked `this.exists({ slug })` before `save()`. `exists(partials)` is typed `Partial<Entity<T>>` but only looks at the primary key (`AI.md`: "Existence by key"), so it answered `false` for a taken slug. The following `save()` then failed with only `Failed to save entity`, even under `putnami test --test-verbose`: no SQLSTATE, no constraint name (it was the `articles_slug_key` unique violation).
- Cost: 2 turns, 4 minutes
- Workaround: `(await this.findOne({ slug })) !== undefined`.
- Suggested fix: type `exists()` on the key columns only (or honor every column it is given), and keep the driver's error (SQLSTATE, constraint) in the message or `cause` of the save failure, printed by the test runner.

## F7: `.inject()` on an endpoint replaces what a preset injected
- When: 2026-12-17 22:31 UTC (turn ~70)
- Category: doc
- What happened: my API preset was `endpoint().use(realWorldErrors).inject({ viewer: Viewer })`, and each route added its domain service with `apiEndpoint().inject({ articles: ArticleService })`. The type-check failed on every route: `Property 'viewer' does not exist on type 'ResolvedMap<{ articles: typeof ArticleService; }>'`. A second `.inject()` replaces the first instead of merging. `AI.md` shows presets that call `.inject()` ("Presets and request context") but does not say a later `.inject()` drops it.
- Cost: 1 turn, 3 minutes
- Workaround: the preset only adds the error middleware; each route injects `{ viewer: Viewer, <service> }` itself.
- Suggested fix: merge successive `.inject()` maps (it is what a preset suggests), or document that the last one wins.

## F8: a root provider cannot depend on a composed module's public provider, which endpoints can inject
- When: 2026-12-17 22:32 UTC (turn ~74)
- Category: convention
- What happened: `application().use(composeModules([identityModule, ...])).provide(Viewer, factory, { scope: 'scoped', deps: [IdentityService] })` failed at start: `[missing-dependency] Viewer depends on IdentityService which is not registered in 'app' (fix: add .provide(IdentityService) to your application ...)`, although endpoints of the same application inject `IdentityService` without trouble. So a public provider is visible to the routes but not to the application's own providers.
- Cost: 2 turns, 4 minutes
- Workaround: put `Viewer` in a small `session` module that `.require(IdentityService)`, composed with the domain modules.
- Suggested fix: resolve root providers' deps against the public providers of mounted modules as routes do, or say so in the error ("IdentityService is public in module 'identity': move Viewer into a module composed with it").

## F9: the API test command of the spec doubles the `/api` prefix
- When: 2026-12-17 22:33 UTC (turn ~76)
- Category: spec
- What happened: the brief, the repository's root guide and `specs/api/README.md` say `HOST=http://localhost:<port>/api specs/api/run-api-tests-hurl.sh`, but every request of `specs/api/hurl/*.hurl` is `{{host}}/api/...`, so the suite requested `http://localhost:3000/api/api/users` and got 405 everywhere.
- Cost: 1 turn, 2 minutes
- Workaround: run the unmodified suite with `HOST=http://localhost:3000` (the API is served under `/api` as the spec requires).
- Suggested fix: fix the documented command, or drop `/api` from the Hurl files.

## F10: a scoped provider declared in a module resolves its deps in the root container
- When: 2026-12-17 22:33 UTC (turn ~80)
- Category: missing-feature
- What happened: after moving the request-scoped `Viewer` (factory `(resolve) => ... resolve(IdentityService) ...`, `scope: 'scoped'`, `deps: [IdentityService]`) into a `session` module composed with `identity`, the application started, but each request failed with 500: `Failed to resolve inject({ viewer: Viewer }): IdentityService is not registered in container 'app' or its parents. Resolution chain: Viewer`. The start-time validation accepted the graph; the request scope then resolved the factory against the root container, where the module's sibling is not visible. The 500 body also carried the full stack trace to the client in development.
- Cost: 2 turns, 5 minutes
- Workaround: replace the scoped provider by a singleton `Session` (deps `[IdentityService]`) whose methods read the request from `useContext<HttpRequestContext>()` at call time.
- Suggested fix: resolve a scoped provider in the container of the module that declares it, as singletons are, or reject the graph at start instead of at the first request.

## F11: Hurl 7.1.0, the version the brief names, cannot parse the spec's assertions
- When: 2026-12-17 22:34 UTC (turn ~84)
- Category: environment
- What happened: every Hurl file failed with `error: Invalid JSONPath ... JSONPath expression '$[?count($.*) == 1]' is not valid`. The assertion added by the spec commit "specs: now checking no additional keys are passed by the backend" uses an RFC 9535 function (`count()`), which Hurl 7.1.0 does not support. Hurl 8.1.0 parses it.
- Cost: 3 turns, 4 minutes
- Workaround: installed Hurl 8.1.0 as `~/.local/bin/hurl` (7.1.0 kept as `hurl-7.1.0`); the suite itself is unmodified.
- Suggested fix: the brief and `specs/api/README.md` should name the minimum Hurl version (8.x).

## F12: serving a file from outside the workspace: an ignored option, then a silent 404
- When: 2026-12-17 22:38 UTC (turn ~110)
- Category: doc
- What happened: the brief requires `assets/theme/styles.css` (outside the workspace) at `/styles.css`, and the E2E suite needs `default-avatar.svg`. The static-files guide says a folder can be "copied into `.gen/public/` by `options.generate.assets`", without the shape of that option. `options.generate.assets` in `putnami.json` was silently ignored (no warning, nothing copied). The shape that works is in `llms-full.txt` only, under "Build-time assets": `package.json` `putnami.application.assets: [{ from, to }]`. Then `staticFiles()` answered 404 for both files, with only a serve-log warning `StaticPlugin: no static routes registered (static loader missing); files under the public folder will 404`: the static loader is generated only when the project has a `public/` folder, even when every file comes from `.gen/public/`.
- Cost: 6 turns, 8 minutes
- Workaround: `package.json` `"putnami": { "application": { "assets": [{ "from": "../../../../assets/theme/styles.css", "to": "public/styles.css" }, ...] } }`, plus an empty `apps/conduit/public/.gitkeep`.
- Suggested fix: validate `putnami.json` options against the schema and warn on unknown keys; document the asset copy where `static-files.md` mentions it; generate the static loader when `.gen/public/` holds copied assets.

## F13: `<Style href>` renders a `<style href>` element, not a stylesheet link
- When: 2026-12-17 22:39 UTC (turn ~125)
- Category: doc
- What happened: `doc/document-management.md`, section "Stylesheets / Adding Styles", shows `<Style href="/styles.css" />` to add a stylesheet. The server rendered `<style href="/styles.css"></style>` in `<head>`, which the browser ignores: the page was unstyled. `<HeaderLink rel="stylesheet" href="..." />` (only named in a list at the end of the same page, with no example) renders the `<link>`.
- Cost: 2 turns, 3 minutes
- Workaround: `<HeaderLink rel='stylesheet' href='/styles.css' />` in the root layout.
- Suggested fix: make `<Style href>` render `<link rel="stylesheet">` (or reject `href`), and fix the example.

## F14: where to widen the Content-Security-Policy of the pages
- When: 2026-12-17 22:42 UTC (turn ~140)
- Category: doc
- What happened: the default CSP of the pages (`img-src 'self' data:`, `style-src 'self' 'unsafe-inline'`) blocks the Ionicons and Google Fonts stylesheets the RealWorld head loads and every user avatar on another host. `doc/configuration.md` of `@putnami/web` lists `securityHeaders` among the options of `react()`; `react({ securityHeaders: { contentSecurityPolicy } })` broke generation: `Config validation failed for 'putnami.react': putnami.react.securityHeaders must be of type boolean`. The option that works is on the server, `http({ securityHeaders: { contentSecurityPolicy } })`, and the page nonce is still appended to `script-src`, which no page says.
- Cost: 3 turns, 4 minutes
- Workaround: `http({ securityHeaders: { contentSecurityPolicy: CSP } })` with the hosts the templates need.
- Suggested fix: document, next to the security headers, how a page's CSP is customized and that the script nonce is appended to a custom `script-src`.

## F15: running the shared Playwright suite from a workspace project
- When: 2026-12-17 22:46 UTC (turn ~160)
- Category: tooling
- What happened: the E2E suite lives outside the workspace (`specs/e2e`) and imports `@playwright/test`, which nothing above `specs/e2e` installs. Three separate problems followed: `npx playwright` picked the machine's global Playwright, which could not load an ESM config (`Cannot use 'import.meta' outside a module`); with the project's own binary, `specs/e2e/playwright.base.ts` failed with `MODULE_NOT_FOUND: @playwright/test` (Node resolves from the file's own folder); and once the suite ran, `putnami test --projects conduit` failed in its `types` step on `../../../../specs/e2e/playwright.base.ts: Cannot find module '@playwright/test'`, because the type-check follows the config's import out of the workspace.
- Cost: 5 turns, 8 minutes
- Workaround: `putnami deps add @playwright/test@1.63.0 --projects conduit` (the version of the installed browsers); run `NODE_PATH=apps/conduit/node_modules apps/conduit/node_modules/.bin/playwright test -c apps/conduit/playwright.config.ts`; in `apps/conduit/tsconfig.json`, `paths: { "@playwright/test": ["./node_modules/@playwright/test"] }` and `rootDir` widened to the repository.
- Suggested fix: a documented way to run an external Playwright suite against a served workload (for example a `putnami e2e` task, or a template with a `playwright.config.ts`), and a way to keep a config file out of the `types` step.

## F16: the workspace does not stop a domain from importing another domain's internals
- When: 2026-12-17 22:52 UTC (turn ~170)
- Category: missing-feature
- What happened: the addendum asks to enforce that a domain uses another only through its public services. An import of a project that is not declared fails the type-check (each project only sees its own `node_modules`), which is good. But a declared dependency can be reached past its entry point: `import type { ArticleRecord } from 'articles/src/tables'` in `libs/comments` built without a warning, because the library template's `package.json` has `main` and no `exports`. Neither `putnami.json` nor the CLI has a notion of a project's public surface or of allowed edges between projects (layers, tags), and `projects sync` only warns on declared edges that no import backs.
- Cost: 2 turns, 4 minutes
- Workaround: `"exports": { ".": "./src/index.ts" }` in each library's `package.json`, so the resolver refuses deep imports; inside a module, `visibility: 'private'` keeps repositories out of the container's public view.
- Suggested fix: write `exports` in the library template; offer edge rules in the workspace (for example tags with allowed dependencies, checked by `putnami lint`), and report deep imports into another project.

## F17: `--impacted` sees no tracked change when the workspace is a subfolder of the git repository
- When: 2026-12-17 22:54 UTC (turn ~185)
- Category: tooling
- What happened: to check the report's claim about impact, I appended a comment to `libs/comments/src/index.ts` and ran `putnami test --impacted --baseline HEAD --dry-run`: `No impacted projects found against HEAD`. The only change it noticed was the untracked `REPORT.md` ("changed at the workspace root and belong to no project"). Staging the file, or diffing against `origin/work/adoring-thompson-4y8k45` (which lacks the whole workspace), gave the same empty plan. Without `--baseline`, it could not resolve one and selected every project. The workspace lives in `implementations/putnami-modular/` of the repository; tracked paths seem to be compared without that prefix. `--debug` shows nothing about the diff.
- Cost: 4 turns, 6 minutes
- Workaround: select by graph instead: `putnami projects deps <p> --dependents --transitive`, then `--projects <p>,<dependents>`; the cache still skips what did not change.
- Suggested fix: compute changed paths relative to the workspace root (`git diff --relative` from it), and say in `--debug` which paths the diff produced and how they were mapped.

## E1: the evolution's Hurl command expands `$HOST` before setting it, and doubles `/api`
- When: 2026-12-17 22:57 UTC (turn ~205)
- Category: spec
- What happened: `HOST=http://localhost:<port>/api hurl --test --variable host=$HOST ...` from `EVOLUTION.md` sends `invalid URL </api/users> (Missing scheme ...)`: the shell expands `$HOST` before the `HOST=` prefix applies, so `host` is empty. With the value fixed, `bookmarks.hurl`, like the main suite, already writes `{{host}}/api/...`, so `host` must be the origin (F9).
- Cost: 1 turn, 1 minute
- Workaround: `hurl --test --variable host=http://localhost:3000 --variable uid=$(date +%s) experiments/next-vs-putnami/evolution/bookmarks.hurl`.
- Suggested fix: `export HOST=http://localhost:<port>` on its own line, without `/api`.

## E2: a build fails on regenerated `http-routes.json`, then reruns itself
- When: 2026-12-17 22:56 UTC (turn ~200)
- Category: tooling
- What happened: each time I added a route (here `api/articles/[slug]/bookmark/*` and `app/bookmarks`), `putnami lint,build --projects conduit` printed `conduit build~generate FAIL ... error: generated output "httpRoutes" at apps/conduit/schema/http-routes.json differs from the bytes present before the task ran ... commit them`, `Failed: 1/13 failed`, then `putnami: refreshed apps/conduit/schema/http-routes.json; running lint,build again on them` and `6 succeeded`, with exit code 0. It also happened during the brief, every time a page or route was added. A failure banner for a normal edit, followed by a silent retry, reads like a broken build until the last line.
- Cost: 1 turn, 2 minutes the first time (I took it for a failure)
- Workaround: none needed; read the last summary line.
- Suggested fix: outside CI, report the refresh as an info line rather than a failed task; keep the failure for `--fail-on-drift` and CI.

## E3: `putnami serve` restarts on files Playwright writes into the project, which made two E2E tests flaky
- When: 2026-12-17 23:02 UTC (turn ~225)
- Category: tooling
- What happened: the full E2E run after the change reported `2 flaky` (register then `waitForURL('/')` timing out on `load`). The serve log showed six `[watch] restarting server...` during the run: Playwright writes `test-results/` and `playwright-report/` under `apps/conduit/`, and the watcher restarts on them although both are in `.gitignore`. Each restart drops the requests in flight. The earlier green runs had been lucky (or against the production executable).
- Cost: 3 turns, 5 minutes and one 3.5-minute E2E rerun
- Workaround: `outputDir` and the HTML report moved under the workspace's `.putnami/e2e/` in `playwright.config.ts`.
- Suggested fix: make the serve watcher skip gitignored paths, or only watch the task's declared inputs.
