# Frictions

Putnami canary: CLI `0.8.0-20261221082107-f34c32b57`, framework packages
(`@putnami/web`, `@putnami/application`, `@putnami/database`,
`@putnami/runtime`, `@putnami/typescript`) `0.8.0-20261221123246-15900aa5a`.

## F1: Declaring a workspace dependency before the import exists warns on every later command
- When: 12:51 UTC (turn ~35)
- Category: tooling
- What happened: the brief asks to declare the dependencies between projects
  in the workspace, so I ran `putnami deps add identity --projects profiles`
  (and the other edges of the planned graph) before writing the code that
  imports them. Each command succeeded, then every later `putnami` command
  printed one `workspace.declared_edge` warning per declared edge ("declares a
  dependency on identity in its own language manifest that no import and no
  declared file input of its own backs ... remove it from that manifest"). After
  ten edges, one `deps add` printed 13 warning lines. The warning advises to
  remove the edge I had just been asked to add.
- Cost: 1 turn, 1 minute (reading the warnings, deciding to ignore them).
- Workaround: none needed; the warnings stop once the sources import the
  dependencies. I kept the edges.
- Suggested fix: do not warn about an edge `deps add` wrote in the same
  session until a build or lint runs, or print the warning once per command
  run rather than once per project load, and say that it clears once a source
  imports the dependency.

## F2: A domain module cannot use a sibling's public provider unless the two are composed
- When: 12:54 UTC (turn ~42)
- Category: missing-feature
- What happened: `application().use(identityModule()).use(profilesModule())`,
  where `profiles` `.require(UserService)` and `identity` provides it with
  `visibility: 'public'`, fails at start: "Module 'profiles' requires
  UserService, which module 'identity' provides, but the two are not composed.
  Fix: compose them with composeModules([identity, profiles]) ...". Public
  means visible to the root, not to the root's other modules. The message is
  exact this time and names the right fix (the 0.7.1 run got a wrong one).
- Cost: 1 turn, 1 minute.
- Workaround: `composeModules([identityModule(), profilesModule(), ...])` in
  the application and in each domain's tests.
- Suggested fix: let a module's `.require()` resolve against the public
  providers of its siblings by default, since that is what `visibility:
  'public'` reads as; or say in the DI guide, next to `visibility`, that public
  stops at the parent and that sibling domains need `composeModules`.

## F3: A domain's test database lacks the tables of the domains it depends on
- When: 12:55 UTC (turn ~45)
- Category: missing-feature
- What happened: `putnami test --projects profiles` provisioned a database with
  the migrations of `profilesModule` only. The test composes `identityModule`
  too (ProfileService needs UserService), so the first query failed with
  `relation "users" does not exist`. The library guide (`test-database.md`,
  "In a library that owns tables and migrations") says the bundle comes from
  the modules the entry point exports, and does not say what happens to the
  migrations of a dependency's module, nor how to add them.
- Cost: 2 turns, 2 minutes.
- Workaround: start the test application with `sql({ autoApply: true })`, which
  applies the migrations of every composed module at startup; `provision()`
  had already applied the library's own, and they were not re-applied. The
  guide says to use `sql()` without `autoApply` under `provision()`.
- Suggested fix: bundle, for a library's tests, the migrations of the
  workspace libraries its exported module requires (or that the test
  composes), or document `autoApply` as the way to add them.

## F4: `putnami serve` restarts the server on files a test runner writes into the project
- When: 13:12 UTC (turn ~75)
- Category: tooling
- What happened: with `putnami serve conduit --port 3100` running in watch
  mode, the Playwright suite (config in `apps/conduit/`) writes its
  `test-results/` folder into the project. The watcher regenerated and
  restarted the server on each write: the log shows "Found 1 layouts, 10
  pages" 205 times and "[watch] server restarted" during the run, so tests
  failed and retried until I stopped the run after 10 minutes. `test-results`
  is a well-known output folder, and nothing in the log says which file
  triggered each restart.
- Cost: 3 turns, about 12 minutes (most of it the wasted E2E run).
- Workaround: `outputDir: '../../.playwright/test-results'` in the Playwright
  config, outside the project, and gitignored.
- Suggested fix: ignore gitignored paths and common tool outputs
  (`test-results`, `playwright-report`, `coverage`) in the serve watcher, and
  name the changed path in the "server restarted" line.

## F5: The test task type-checks a config file the project's tsconfig does not include
- When: 13:20 UTC (turn ~88)
- Category: tooling
- What happened: `putnami test --projects conduit` failed in `test~types` on
  `apps/conduit/playwright.config.ts` ("Cannot find module
  '@playwright/test'", from the shared `specs/e2e/playwright.base.ts` outside
  the workspace), although the project's `tsconfig.json` `include` lists only
  `src/**` and `test/**`.
- Cost: 1 turn, 1 minute.
- Workaround: `"exclude": ["playwright.config.ts", "playwright.*.config.ts"]`
  in the project's `tsconfig.json`.
- Suggested fix: type-check what the tsconfig includes, or name in the error
  that the file was added by the task (and why) rather than by the tsconfig.

## F6: Boundaries hold for imports, not for tables
- When: 13:23 UTC (turn ~95)
- Category: missing-feature
- What happened: the brief asks to enforce the domain boundaries with what the
  workspace offers. `putnami validate` (`validate~imports`) refuses an import
  of a path a project's `package.json` `exports` does not declare, with a clear
  message, and the build's type check fails on it too: a domain cannot import
  another's table definition. But the four domains share one datasource and
  one schema, and nothing stops a service of `profiles` from running
  `SELECT ... FROM users` through its own repository's `conn()`. A
  `provideRepository(T, { visibility: 'private' })` hides the repository, not
  the table. `validate` is also not part of `lint,test,build`, so it runs only
  when called.
- Cost: 1 turn (checking what is and is not enforced).
- Workaround: none; the rule "a domain reads only its own tables" is a
  convention, kept by review.
- Suggested fix: let a module declare the tables (or the schema) it owns, and
  fail at startup or in `validate` when a repository or migration of another
  module names them; or provision one schema and one role per module in
  `infra/requirements.json`. Run `validate~imports` as part of `lint`.

## E1: The impacted dry run cannot say what the cache will serve, and needs a baseline on a work branch
- When: 13:26 UTC (evolution, turn ~10)
- Category: tooling
- What happened: `putnami lint,test,build --impacted --dry-run`, as the
  workspace `AGENTS.md` advises before a commit, first selected every project:
  "--impacted could not compute the change set (resolve git baseline: the
  remote's default branch has no local ref; run `git fetch origin
  main:refs/remotes/origin/main`, or pass --baseline)". The message is clear
  and names both fixes. With `--baseline HEAD` the selection was right: 2
  projects selected (`conduit`, `bookmarks`), 4 as dependency builds only, and
  the root `package.json`, `bun.lock` and `putnami.workspace.json` changes were
  attributed to the projects they concern instead of invalidating every
  project. But every one of the 33 planned tasks read `UNKNOWN` (29) or
  `NO-CACHE` (4), several with reasons that cross unrelated projects
  ("identity test~generate: UNKNOWN: depends on bookmarks lint~check"), so
  the dry run answers which projects run, not which tasks the cache serves.
  The real run then served 8 of 31 tasks from the cache: the generate steps of
  the four untouched domains.
- Cost: 2 turns, 2 minutes.
- Workaround: `--baseline HEAD`, then the real run to learn the cache hits.
- Suggested fix: on a branch whose upstream is not the default branch, take
  the merge base with the upstream or the branch point as the baseline; in the
  dry run, resolve as cached the tasks whose inputs no selected writer (such
  as `lint --fix`) can touch, and say which writer makes a task unknown.

## E2: A domain's tests must name every domain its dependencies require
- When: 13:25 UTC (evolution, turn ~6)
- Category: missing-feature
- What happened: `bookmarks` uses only `articles`, but its test composes
  `articlesModule()`, which `.require()`s `ProfileService`, which needs
  `UserService`: the test failed to type-check on `import ... from 'profiles'`
  until `profiles` and `identity` were added as devDependencies of
  `bookmarks`. Each domain's test assembles the full chain of modules below
  it by hand, in the right order, with `composeModules` and `autoApply` (F2,
  F3).
- Cost: 1 turn, 1 minute.
- Workaround: `putnami deps add profiles --dev --projects bookmarks` (and
  `identity`), and the full chain in the test's `composeModules`.
- Suggested fix: a test helper that starts a module with the modules its
  `require()`s resolve to in the workspace graph (and their migrations), such
  as `createTestApp({ modules: [bookmarksModule()], withRequirements: true })`.
