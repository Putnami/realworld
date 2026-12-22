# Frictions: RealWorld with Putnami TypeScript (canary)

Each entry is written when the friction happens.

## F1: The shared theme cannot be served from outside the workspace
- When: 2026-12-22T14:12Z (turn ~40)
- Category: missing-feature
- What happened: the brief wants `assets/theme/styles.css` (and the default avatar) of the repository served at `/styles.css`. `doc/static-files.md` of `@putnami/application` documents `options.generate.assets` to copy a file from outside the project, but states that a `from` outside the workspace fails the build. The workspace is `implementations/putnami/`, a subfolder of the repository, so the theme is outside it.
- Cost: no turn lost (the doc says so up front), but the files are now vendored copies that can drift from the source.
- Workaround: copied `styles.css` and `default-avatar.svg` into `conduit/public/` and added `staticFiles()`.
- Suggested fix: allow `from` to name a file of the enclosing Git repository (or an explicit allowlist in `putnami.workspace.json`), so a workspace nested in a larger repository can serve a shared asset without a copy.

## F2: `putnami serve` does not say which database it connected to
- When: 2026-12-22T14:13Z (turn ~45)
- Category: error-message
- What happened: I had started a local PostgreSQL on port 5432 for the run. `putnami serve conduit --port 3000` logged `serve database: none started: the composed run hands the service its configuration`, then `migration applied` four times, but my server shows no new database. The app works, so a database is provisioned somewhere, but the log never names its URL, nor how to open a `psql` on it.
- Cost: one extra command (listing my server's databases) to understand where the data went; ~1 minute.
- Workaround: none needed; I used the API and the pages to inspect data.
- Suggested fix: print the database URL (password masked) of the composed run, with a hint such as `putnami db shell conduit`, next to `listening`.

## F3: The strict tsconfig refuses `claims.sub` on the verified JWT claims
- When: 2026-12-22T14:12Z (turn ~42)
- Category: convention
- What happened: `verifyHmacJwt(token, { secret })?.sub` failed `putnami build` with `Property 'sub' comes from an index signature, so it must be accessed with ['sub']` (`noPropertyAccessFromIndexSignature`). The project's `AGENTS.md` warns about the flag for `process.env`, and the authentication guide's own example (`verifyHmacJwt(...)?.sub`) uses the dot form that this tsconfig refuses.
- Cost: one build cycle, under a minute.
- Workaround: `?.['sub']`.
- Suggested fix: type the standard claims (`sub`, `exp`, `iat`, `iss`, `aud`) as named members of the claims type, or write the guide's example in the form the template's tsconfig accepts.

## F4: `putnami serve --watch` fails for good when a dependency is added while it runs
- When: 2026-12-22T14:15Z (turn ~55)
- Category: tooling
- What happened: with `putnami serve conduit --port 3000` running, `putnami deps add @playwright/test@1.63.0 --projects conduit --dev` edited `package.json`. The watcher restarted at once, before the install had linked the package, and its generate step failed with `declares @playwright/test, which no node_modules from the project up to the workspace root holds ... run putnami install`. The package was in fact installed a moment later, but the watcher stayed on `failed — waiting for changes...`, and the app answered every page with `/conduit is not serving yet`. I only saw it because the whole E2E run failed in 10 s timeouts.
- Cost: one wasted E2E run (30 tests failing) and three turns to find the cause; ~4 minutes.
- Workaround: `putnami install` (a no-op), then touch a source file so that the watcher rebuilds.
- Suggested fix: have the watcher wait for a running `deps add`/`install` of the workspace (a lock), or retry the generate step once the lockfile settles, instead of failing on a half-installed tree.

## F5: No documented way to run a Playwright suite through the CLI
- When: 2026-12-22T14:15Z (turn ~52)
- Category: doc
- What happened: the workspace rules say to test with `putnami test`, which runs `bun test` on the project's own tests. The brief's E2E suite is Playwright, outside the project (`specs/e2e`), importing `@playwright/test`. Neither `putnami help --all`, the skills nor the `@putnami/*` guides say how to run a Playwright suite (a `putnami e2e`, a task, or a sanctioned `bunx playwright`).
- Cost: one turn of searching; ~2 minutes.
- Workaround: `putnami deps add @playwright/test@1.63.0 --projects conduit --dev` (the version of the preinstalled browser), a `conduit/playwright.config.ts` extending the shared base, and `NODE_PATH=conduit/node_modules node_modules/.bin/playwright test` so that the spec files outside the workspace resolve `@playwright/test`.
- Suggested fix: document the Playwright recipe (or offer a `putnami e2e` verb that starts `serve` and runs a Playwright config against it).

## F6: `putnami lint` rewrites source files by default, under a running dev server
- When: 2026-12-22T14:25Z (turn ~70)
- Category: tooling
- What happened: `putnami lint --projects conduit`, which I ran as a check while the E2E suite ran against `putnami serve`, applied the formatter's fixes and reported afterwards `lint --fix rewrote 9 files in conduit; review the change and commit it`. Rewriting `src/` restarted the watched dev server in the middle of the E2E run. The run happened to pass, but a check that edits files is a surprise: the workspace guidance presents `putnami lint` as a check, next to `test` and `build`.
- Cost: no failure this time; one extra E2E run to be sure the restart did not hide anything (~3 minutes of wall time).
- Workaround: re-ran the E2E suite once the tree was stable.
- Suggested fix: make `putnami lint` check only (exit non-zero, list the fixes) and `putnami lint --fix` write; or at least say in `AGENTS.md` that `lint` writes.

## F7: The default Content-Security-Policy blocks the theme's head links; the warning sits in the request log
- When: 2026-12-22T14:31Z (turn ~85)
- Category: doc
- What happened: the RealWorld head loads Ionicons from cdnjs and the fonts from Google Fonts; user avatars are images on any HTTPS host. The default policy of `react()` (`style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:`) refuses all three in a browser. The E2E suite passed anyway (it checks the `src` attributes and the icons' boxes, not that they load), so I only noticed it while comparing with the earlier runs. The dev server did warn, clearly, once per route (`the page's Content-Security-Policy refuses https://cdnjs.cloudflare.com to its link ... add https://cdnjs.cloudflare.com to style-src in react({ securityHeaders: { contentSecurityPolicy } })`), but among hundreds of request lines of `putnami serve`, and nothing warns about `img-src` for images the body renders. Earlier I had given the delete-comment and remove-tag icons a minimum size so that Playwright could click them: the real cause was the blocked icon font, not a missing CDN.
- Cost: two turns to set the policy, one more production E2E run; ~5 minutes, plus a workaround that was not needed.
- Workaround: `react({ securityHeaders: { contentSecurityPolicy } })` with the two CDNs in `style-src`/`font-src` and `https:` in `img-src`.
- Suggested fix: print the CSP refusals once in a summary after `ready` (or with `putnami serve`'s first page), not interleaved with request lines; and mention in the `build-a-web-app` guide that an external stylesheet or image needs the policy extended.
