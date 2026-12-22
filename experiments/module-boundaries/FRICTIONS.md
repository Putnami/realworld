# Frictions

Met while preparing the variants and the reference implementation, with the CLI, the extension and the framework
packages at `0.8.0-20261222125010-ab276918e`. Paths are relative to `implementations/conduit/` of a variant.

## F1: `putnami lint` can fail without showing the error

- Category: tooling. Cost: it would have hidden the import rule from whoever works on the `modules` variant.
- What happens: lint prints 10 diagnostics (`max-diagnostics`) in the order of Biome, not the errors first. With ten
  warnings before it, the error that fails the task is not printed, and nothing says that some were left out.
- Reproduction, in the `modules` variant: remove `options` from `putnami.workspace.json`, append a dozen functions
  with an `await` in a loop to `apps/conduit/src/articles/article.service.ts`, import `../identity/users.table` in
  `apps/conduit/src/profiles/profile.service.ts`, then run `putnami lint --all --no-fix`. It answers `FAIL` and lists
  warnings only.
- Workaround: `"@putnami/typescript:lint": { "max-diagnostics": 100 }` in the workspace of the three variants.
- Suggested fix: print errors before warnings, and say how many diagnostics were left out.

## F2: `putnami lint` checks no import between the folders of one project

- Category: missing feature. Cost: a few trials.
- What happens: `lint~imports` holds the boundaries between workspace projects. Inside a project, a module's folder is
  open: `import { UsersTable } from '../identity/users.table'` in another module passes, `module()` or not.
- Reproduction: that import in the `folders` variant; `putnami lint --all` passes.
- Workaround: Biome's `noRestrictedImports` with a `patterns` group, in `overrides` of `biome.json`. Two limits of its
  globs shape the rule: `*` also matches `..`, so `!../**/../*` is needed, and character classes are refused. It also
  refuses an import from one route folder of `src/app/` into another.
- Suggested fix: apply the check of `lint~imports` to the folders whose `index.ts` exports a `module()`.

## F3: `ownTables()` does not see the queries of a service

- Category: missing feature, documented (`@putnami/database`, `doc/transactions.md`).
- What happens: another module's repository of an owned table, or a migration that names it, fails the build with a
  clear message. A query through `conn()` is not read.
- Reproduction: in the `modules` or `projects` variant, make `ProfileService.idOf` run
  ``SELECT u.id FROM users u WHERE u.username = ${username}`` through `this.follows.conn('read')`;
  `putnami lint,test,build --all` passes.
- Workaround: none; the analyzer of this folder counts such queries.
- Suggested fix: under test, read the tables of each statement a module's repository sends, and refuse a foreign one.

## F4: The error of `ownTables()` ends with an internal stack frame

- Category: error message. Cost: none, the first line is right.
- What happens: "Module 'profiles' registers a repository of table "users", which module 'identity' owns: use a public
  service of 'identity' instead" is followed by `(at at ya (/…` and a path inside the bundle.
- Reproduction: declare `Table('users', …)` in `profiles`, register a private repository of it in the module, then run
  `putnami build --all`.
- Suggested fix: drop the frame, or name the file that registers the repository.

## F5: `putnami test --e2e` is in no guide, and reports no count

- Category: documentation, tooling. Cost: 1 trial.
- What happens: only `putnami test --help` describes the flag. The testing guide still says that `putnami test` runs no
  browser, and starts Playwright by hand. The run then prints nothing for minutes, and ends with
  `conduit test~e2e done 2.6m`: not how many tests passed or were skipped.
- Reproduction: `putnami test --projects conduit --e2e` in any variant; search `--e2e` in
  <https://putnami.dev/llms-full.txt>.
- Suggested fix: a section in the guide, and the counts on the task's line, as `test~test` prints them.

## F6: Import order is reported, and not fixed

- Category: tooling. Cost: 1 turn.
- What happens: `lint` runs with `--fix` by default and leaves unsorted imports as they are. It prints
  `info: Sort these imports.` only in a run that fails for another reason, where these lines take the place of the
  error (F1).
- Reproduction: swap the two imports of `apps/conduit/src/api/tags/get.ts`; `putnami lint --all` passes and rewrites
  nothing. Add an error elsewhere: the notice appears.
- Workaround: the imports of the three variants were sorted once with Biome's `organizeImports`.
- Suggested fix: apply `organizeImports` with `--fix`, since the generated `biome.json` turns it on.

## F7: `runInTransaction()` needs a context that a service test does not have

- Category: error message, documentation. Cost: 1 turn.
- What happens: a test that calls a service which uses `runInTransaction()` fails with "useContext() called outside of
  runInContext(). Wrap your execution in runInContext()." Neither the transactions guide nor the test database guide
  says that a test needs it, nor that it comes from `@putnami/runtime`.
- Reproduction: in the reference implementation, call `account.delete()` without `runInContext({}, …)` in
  `test/account/account.service.test.ts`.
- Suggested fix: let `runInTransaction()` open a context when there is none, or show the test in the guide.

## F8: `putnami deps add` accepts a dependency that stops the workspace from loading

- Category: tooling. Cost: none here; it was tried on purpose.
- What happens: a dependency that closes a cycle between projects is written, with exit status 0 and a warning of
  seven lines. Every later `lint`, `test` or `build` then fails before its first task. `deps remove` repairs it.
- Reproduction, in the `projects` variant: `putnami deps add articles --projects identity`, then
  `putnami lint --all`.
- Suggested fix: refuse the edit, and name the cycle in one line.

## F9: `find()` stops at 1,000 rows without saying so

- Category: missing feature, documentation. Cost: wrong results, unseen by the tests of the reference implementation.
- What happens: without `limit`, a repository's `find()` returns 1,000 rows at most. Nothing tells the caller that
  there were more: no error, no flag, no log line. An export is then incomplete, and a deletion that lists the rows first
  leaves the others behind. The default is documented with the `limit` option in `doc/repository.md`; `AI.md` only
  says that `maxRowLimit` caps a `find()` at 10,000. The runners of the experiment met the limit and wrote SQL instead.
- Reproduction: in the reference implementation, give a user 1,200 articles, then call `GET /api/user/export` and
  `DELETE /api/user`: 1,000 articles are exported, and 200 stay in the database.
- Suggested fix: log a warning when an implicit limit cuts a result, or fail; offer an explicit way to read all the
  rows; and state the default in `AI.md`.

## F10: The test files of one project run one after the other by default

- Category: tooling. Cost: checks twice as long as needed in an application kept in one project.
- What happens: `putnami test` runs projects in parallel, and the files of one project in sequence. `--parallel` runs
  them in parallel, and is described only in `putnami test --help`.
- Reproduction: `putnami test --all --no-cache` on `d15e23b` takes 22 s, and 9 s with `--parallel=4`, on 4 cores.
- Suggested fix: turn it on by default when each suite has its own database, or name the option at the end of a slow
  run.

## Gone with this version

These workarounds of the application the variants come from were removed, and nothing broke:

- `composeModules()` around sibling modules: each resolves the others' public services.
- `sql({ autoApply: true })` in the tests of a library: its test database has the tables of the modules it requires.
- A Playwright configuration per suite, with its environment variables on the command line: `putnami test --e2e`
  serves the application and passes `BASE_URL`.
