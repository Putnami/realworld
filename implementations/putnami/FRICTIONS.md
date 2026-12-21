# Frictions: RealWorld in Putnami TypeScript (canary)

CLI `0.8.0-20261221082107-f34c32b57`; `@putnami/web`, `@putnami/application`,
`@putnami/database`, `@putnami/runtime` and the `@putnami/typescript` extension at
`0.8.0-20261221123246-15900aa5a`; template `typescript-web-database@0.8.0-20261220111912-08adec212`.

## F1: Migrations order by namespace first, so domains that reference each other need ordered namespace names
- When: 12:50 UTC (turn ~22)
- Category: convention
- What happened: one domain folder per table group (`users`, `articles`, `comments`) with one `sqlSourceInline` namespace each, as the template's layout suggests. The `putnami-add-table` skill says migrations apply in byte order of `<namespace>/<name>`, so `articles/...` runs before `users/...` and its `REFERENCES users(id)` would fail, whatever the timestamps in the migration names say. The guide `build-a-web-app.md` and `database/AI.md` only say "in byte order of the name", which reads as the timestamp.
- Cost: ~1 turn, no failed run (the skill said it).
- Workaround: namespaces `conduit-1-users`, `conduit-2-articles`, `conduit-3-comments`.
- Suggested fix: order migrations across namespaces by migration name (the timestamp), or let a source declare `after: ['users']`; at least say "namespace first" in `database/AI.md` and `migrations.md` where the order is described.

## F2: `putnami serve` restarts on every file written under the project, test reports included
- When: 13:05 UTC (turn ~75)
- Category: tooling
- What happened: the Playwright config sits in the project folder, as the brief asks, so Playwright wrote `conduit/test-results/` there. The watching `putnami serve conduit --port 3000` restarted the server 88 times during the E2E run ("server restarted — open pages reload"), and the requests that fell in a restart failed: 21 of 27 failures were `Failed to register user: 503` or a `waitForURL` timeout, not application bugs.
- Cost: one full E2E run (~5 min) and a turn to find the cause in the serve log.
- Workaround: `outputDir: '../.e2e-results'` in `playwright.config.ts`, ignored by Git.
- Suggested fix: watch only the inputs of the build (`src/`, `conf/`, `public/`, the manifests), or honour `.gitignore` plus a default ignore list (`test-results`, `playwright-report`, `coverage`); log which file triggered a restart.

## F3: No CLI entry point for a Playwright suite
- When: 13:00 UTC (turn ~70)
- Category: missing-feature
- What happened: `AGENTS.md` says to run tests through `putnami`, but `putnami test` runs the project's `bun test` suites only, and `putnami help --all` lists no E2E or Playwright task. The shared suite lives outside the workspace (`specs/e2e`), so its `import '@playwright/test'` does not resolve from the project's `node_modules` either (`Cannot find module '@playwright/test'`).
- Cost: 2 turns.
- Workaround: `putnami deps add @playwright/test@1.63.0 --projects conduit --dev`, then `NODE_PATH=$PWD/node_modules node_modules/.bin/playwright test` from the project. Playwright's own `webServer` check also failed through the session's HTTPS proxy until `NO_PROXY=127.0.0.1,localhost` was set (environment, not framework).
- Suggested fix: a documented way to run a Playwright suite as a project task (`putnami test --e2e`, or a `playwright` target the TypeScript extension recognises), with the served app's address handed to it.

## F4: The project's type-check follows `playwright.config.ts` into the shared suite outside the workspace
- When: 13:08 UTC (turn ~85)
- Category: tooling
- What happened: `putnami test --projects conduit` failed in `test~types` on `../../../specs/e2e/playwright.base.ts:1: error: Cannot find module '@playwright/test'`. The task checks every TypeScript file of the project, not only the `include` of `tsconfig.json`, so the Playwright config the brief asks for pulled the shared base config in. The message was good: it named the importing chain and said to leave the importing file out, without saying how.
- Cost: 1 turn.
- Workaround: `"exclude": ["playwright.config.ts"]` in the project's `tsconfig.json`, which the task honours.
- Suggested fix: say in the message that the project's `tsconfig.json` `exclude` is the way to leave a file out.

## F5: `--impacted` finds no baseline on a work branch and runs everything
- When: 13:11 UTC (turn ~90)
- Category: tooling
- What happened: the closing `putnami lint,test,build --impacted --enforce-coverage` that `AGENTS.md` asks for printed `--impacted could not compute the change set (resolve git baseline: the remote's default branch has no local ref; run git fetch origin main:refs/remotes/origin/main, or pass --baseline) — selecting EVERY project.` The branch is cut from `work/adoring-thompson-4y8k45`, not from the remote's default branch.
- Cost: none here (one project); the hint is clear.
- Workaround: none needed; the whole workspace is one project.
- Suggested fix: fall back to the merge base with the branch's upstream, or the nearest remote branch, before selecting everything.
