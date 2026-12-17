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
- When: 2026-12-17 22:33 UTC (turn ~50)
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
- What happened: the brief, `CLAUDE.md` and `specs/api/README.md` say `HOST=http://localhost:<port>/api specs/api/run-api-tests-hurl.sh`, but every request of `specs/api/hurl/*.hurl` is `{{host}}/api/...`, so the suite requested `http://localhost:3000/api/api/users` and got 405 everywhere.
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
