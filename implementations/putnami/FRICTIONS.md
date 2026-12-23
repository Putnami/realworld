# Frictions: RealWorld with Putnami TypeScript (canary)

Each entry was written when it happened. Times are UTC, on 2026-12-23. The run
started at 10:54:59.

## F1: The shared theme lives outside the workspace, so `options.generate.assets` cannot copy it
- When: 10:58 (turn ~22)
- Category: convention
- What happened: `@putnami/application` `doc/static-files.md` documents
  `options.generate.assets` with the very example `{ "from": "/assets/theme/styles.css", "to": "public/styles.css" }`,
  but a leading `/` means the workspace root (`implementations/putnami/`), and a
  `from` outside the workspace fails the build. The RealWorld theme is in the
  repository root, two levels above the workspace.
- Cost: one read, no failed command (under a minute).
- Workaround: copied `assets/theme/styles.css` and `assets/media/default-avatar.svg`
  into `conduit/public/` (vendored, excluded from the line counts).
- Suggested fix: allow a `from` inside the enclosing Git repository (or an explicit
  opt-in such as `"allowOutsideWorkspace": true`), since a workspace nested in a
  larger repository is a common layout.

## F2: `public/` is not served until `staticFiles()` is added
- When: 11:04 (turn ~45)
- Category: convention
- What happened: `/styles.css` answered 404 on the first serve. The project's
  `AGENTS.md` does say that `public/` is served only once `src/main.ts` adds
  `.use(staticFiles())`; I had read it and forgot it, because the template ships
  no `public/` folder and its `main.ts` does not mount the plugin.
- Cost: 1 turn, 1 minute.
- Workaround: `.use(staticFiles())` in `src/main.ts`.
- Suggested fix: mount `staticFiles()` in the `typescript-web*` templates (it serves
  nothing when there is no `public/`), or have `putnami serve` warn when a
  `public/` folder exists and no plugin serves it.

## F3: The root `playwright.config.ts` breaks the type-check of the tests
- When: 11:05 (turn ~55)
- Category: error-message
- What happened: the first `putnami test --projects conduit --e2e` failed in
  `test~types`: `../../../specs/e2e/playwright.base.ts:1: error: Cannot find module '@playwright/test'`.
  The task type-checks every file the project's files import, and the config
  imports the shared base config outside the workspace. The error came with an
  `info:` line that named the fix (exclude the config in `tsconfig.json`).
- Cost: 1 turn, under a minute; the message was good.
- Workaround: `"exclude": ["playwright.config.ts"]` in `conduit/tsconfig.json`.
- Suggested fix: leave `playwright.config.ts` out of `test~types` by default, as the
  `--e2e` step owns it.

## F4: `putnami test --e2e` printed nothing for ten minutes, and `-t` does not filter it
- When: 11:16 (turn ~60)
- Category: tooling
- What happened: the first full E2E run (`putnami test --projects conduit --e2e`)
  showed only the unit-test lines, then nothing for over ten minutes while
  Playwright retried failing tests (15 s timeouts, one retry each). Failures were
  only visible by listing `.putnami/out/e2e/conduit/test-results/` by hand. With
  `--test-verbose` the transcript is printed, but only at the end. `-t "Comments"`
  was accepted and ignored by the E2E step: the whole suite ran.
- Cost: about 12 minutes of wall time on a run that was failing for one
  configuration reason (F5), 3 turns.
- Workaround: read the `error-context.md` files under the test-results folder,
  stopped the run, fixed, re-ran the whole suite.
- Suggested fix: stream Playwright's `list` reporter lines (or a pass/fail count)
  while the E2E step runs; pass `-t` through as Playwright's `--grep`, or refuse it
  with `--e2e`; print the test-results path at the start.

## F5: The suite's `API_BASE` must be derived from the port `--e2e` picks
- When: 11:16 (turn ~60)
- Category: convention
- What happened: most failures were `Login failed: credentials invalid`. The suite
  registers users through `API_BASE`, which defaults to the public demo API, and
  `putnami test --e2e` hands the suite only `BASE_URL`, on a free port, so the
  value cannot be given on the command line beforehand.
- Cost: part of the 12 minutes of F4, 1 turn.
- Workaround: `process.env['API_BASE'] ??= \`${baseURL}/api\`` (and `TEST_MODE`) at
  the top of `playwright.config.ts`, before the workers start.
- Suggested fix: document, in the `--e2e` help or the testing guide, that the config
  may derive further variables from `BASE_URL`, with this example.
