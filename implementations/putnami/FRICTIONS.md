# Frictions

Run: Putnami TypeScript on the canary channel (CLI and packages `0.7.2-20261219120029-c50acfb7f`).
Turn numbers are approximate (one turn = one tool round).

## F1: `options.generate.assets` cannot copy a file from outside the workspace
- When: 18:31 UTC (turn ~36)
- Category: missing-feature
- What happened: the brief asks to serve the repository's shared theme `assets/theme/styles.css` at `/styles.css`. The workspace is `implementations/putnami/`, two levels below the repository root, so `{"from": "/../../assets/theme/styles.css", "to": "public/styles.css"}` fails the build: `options.generate.assets source "/../../assets/theme/styles.css" resolves outside the workspace (/home/user/realworld/assets/theme/styles.css); move the file into the workspace`. The error message is clear and says what to do.
- Cost: 1 turn, 1 minute.
- Workaround: copied `styles.css` and `default-avatar.svg` into `conduit/public/` (vendored, excluded from the line count).
- Suggested fix: allow a source under the Git repository root that contains the workspace (a workspace nested in a monorepo of another tool is common), or document the limit next to the option.

## F2: Migrations of several domains apply in namespace order, which the docs do not say
- When: 18:32 UTC (turn ~38)
- Category: doc
- What happened: following the template's layout (one domain folder per table, each with its own `sqlSourceInline({ namespace })`), the first `putnami serve` failed: `Migration "articles/20260101000100-create-articles" failed: relation "users" does not exist`, although the users migration has an earlier timestamp and its plugin is registered first. Migrations sort by their full key `<namespace>/<name>`, so `articles/...` runs before `users/...`. `doc/migrations.md` only says names sort "within the feature's namespace". Putting every source under one shared namespace is refused (`migration provider "sql:conduit" is declared more than once ... give each provider a unique namespace`).
- Cost: 3 turns, 4 minutes.
- Workaround: namespaces that sort in dependency order: `conduit-1-users`, `conduit-2-articles`, `conduit-3-comments`, `conduit-9-demo-seed`.
- Suggested fix: order migrations across namespaces by their timestamp name (the name already carries the intended order), or let a source declare `after: ['users']`; and document the cross-namespace order in `migrations.md` and in the `putnami-add-table` skill, which tells to copy a domain folder for the next table (the next table usually references the first).

## F3: The default Content-Security-Policy blocks the RealWorld head stylesheets without a sign in the server log
- When: 18:40 UTC (turn ~62)
- Category: convention
- What happened: the RealWorld head loads Ionicons from cdnjs and the fonts from Google Fonts. `react()` sends a default CSP (`style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:`) that blocks both, and also blocks avatar images hosted elsewhere. The icon-only controls (the comment trash icon, the tag remove icon) then had no size, so the E2E suite saw them as hidden. Nothing in the server output points at the CSP; the browser console does. The option is documented in `@putnami/web` `doc/configuration.md` (`securityHeaders`), which I found by grepping for "csp".
- Cost: 2 turns, 3 minutes.
- Workaround: `react({ securityHeaders: { contentSecurityPolicy } })` with the two CDNs and `img-src https:`, plus a small `public/app.css` that gives the icon-only controls a minimum size.
- Suggested fix: mention the default CSP in `build-a-web-app.md` and in the `<Style href>` section of `document-management.md` (an external stylesheet needs a CSP entry), or have `putnami serve` log CSP violations it can see (a `report-uri` endpoint in development).

## F4: Running a Playwright suite that lives outside the workspace needs NODE_PATH and a direct call
- When: 18:38 UTC (turn ~57)
- Category: tooling
- What happened: the E2E suite lives in `specs/e2e/`, outside the Putnami workspace, and imports `@playwright/test`. `putnami deps add @playwright/test@1.63.0 --dev` (matching the preinstalled browser) added it to the project, but Node resolves the spec files' imports from `specs/e2e/`, where no `node_modules` exists. The CLI has no task for an external browser suite, so the suite runs with `NODE_PATH=conduit/node_modules node node_modules/@playwright/test/cli.js test`.
- Cost: 2 turns, 2 minutes.
- Workaround: `NODE_PATH` plus a direct call of the Playwright CLI; documented in the README of the implementation.
- Suggested fix: a documented way to declare an end-to-end suite as a project task (`putnami test --e2e`, or a `targets.e2e` entry in `putnami.json` that runs a command with the project's `node_modules` on the resolution path).

## F5: `putnami test` type-checks the Playwright config's import from outside the workspace
- When: 18:43 UTC (turn ~70)
- Category: tooling
- What happened: with `playwright.config.ts` in the project folder, `putnami test --projects conduit` failed in `test~types`: `../../../specs/e2e/playwright.base.ts:1: error: Cannot find module '@playwright/test'`. The task checks every TypeScript file of the project and what they import, not only the `tsconfig.json` includes. The message is good: it names the importing chain and says to leave out the file that imports it.
- Cost: 1 turn, 1 minute.
- Workaround: moved `playwright.config.ts` to the workspace root (`implementations/putnami/`), which belongs to no project.
- Suggested fix: honor the `exclude` of the project's `tsconfig.json` in `test~types`, or document how to keep a tool config out of the type-check.

## F6: The executable started outside its project folder answers 404 for every static file
- When: 18:44 UTC (turn ~74)
- Category: convention
- What happened: I started `.putnami/out/conduit/~build/compile/serve.bundled-linux-x64` from the workspace root. The pages and the API answered, but `/styles.css` and `/default-avatar.svg` answered `404 {"error":"Not Found"}`, with nothing in the log. The `putnami-build-for-production` skill says to start it from the project folder; I had not read it before.
- Cost: 2 turns, 2 minutes.
- Workaround: started it from `conduit/`.
- Suggested fix: embed `public/` in the compiled executable (the client bundle already is), or log at startup that the static directory is missing and where it was looked for.

## F7: No helper verifies an HS256 token outside the `Authorization` header
- When: 18:30 UTC (turn ~30)
- Category: missing-feature
- What happened: `signHmacJwt` now issues the tokens and `hmacJwtStrategy` verifies them, but only from the `Authorization` header. The pages keep the same token in an httpOnly cookie, and no exported function verifies a token given as a string (`verifyJwt` takes a `CryptoKey` and is for the OAuth keys). I grepped the package's `.d.ts` files for one.
- Cost: 1 turn, 2 minutes; about 20 lines of HMAC verification written by hand (`src/auth/jwt.ts`).
- Workaround: a custom `AuthStrategy` that reads the cookie and verifies the HS256 signature with `node:crypto`.
- Suggested fix: a `cookie` option on `hmacJwtStrategy` (`hmacJwtStrategy({ secret, cookie: 'session' })`), or an exported `verifyHmacJwt(token, options)` that the strategy uses.

## F8: The editor's tag input raced the hydration on a cold production executable
- When: 18:47 UTC (turn ~84)
- Category: convention
- What happened: the suite fills the tag input and presses Enter right after the `load` event. The tag pills are React state, so before the page hydrates Enter submits the form natively and publishes the article; the next `page.fill` then times out. It passed on the warm development server and failed once (1 of 92) on the first run against the freshly started production executable. My first fix, re-rendering the editor from the action with `invalid(data, { status: 200 })`, answered a 500: `RangeError: invalid() fails an action with a 4xx or 5xx status, not 200` (a clear message). Returning plain data from the action works, but `forms-and-actions.md` only shows the failure branch of `useActionData()`, so I guessed the success branch's shape (`result.ok ? result.draft`).
- Cost: 5 turns, about 6 minutes (one production E2E run, one no-JavaScript check script).
- Workaround: a hidden first submit button (`intent=addTag`) makes Enter post the form to the action before hydration; the action answers the editor again with the tag added. After hydration the keydown handler adds the tag in the browser.
- Suggested fix: document the success branch of `useActionData()` next to the failure branch, and mention in `build-a-web-app.md` that interactive widgets need a no-JavaScript path, with this pattern as an example.

## E1: `--impacted` cannot narrow a change on a branch where the workspace is new
- When: 22:07 UTC (evolution, turns 25 to 27)
- Category: tooling
- What happened: `putnami lint,test,build --impacted --dry-run` first answered that the remote's default branch had no local ref and selected every project. The message named the fix (`git fetch origin main:refs/remotes/origin/main`, or `--baseline`). After the fetch it diffed against `origin/main`, where the workspace does not exist, so it again selected everything and listed every workspace file as changed. Only `--baseline HEAD` describes the uncommitted change. With a single project the selection is the same either way (`conduit`, 14 jobs), so the cost is in reading the output, not in the run.
- Cost: 2 turns, 1 minute.
- Workaround: `--impacted --baseline HEAD`.
- Suggested fix: when the baseline predates the workspace, say so in the summary and suggest `--baseline HEAD` for uncommitted work.

## E2: `putnami upgrade --global` runs a workspace phase that fails on a missing toolchain
- When: 22:02 UTC (evolution, turn 4)
- Category: tooling
- What happened: the container had the 0.7.1 CLI, so `putnami upgrade --global --channel canary` was run from the workspace to get back the build's version. It installed `0.7.2-20261219120029-c50acfb7f`, then also ran a "Dependencies" phase on the workspace, which failed: the lock pins Bun 1.4.5, the machine had 1.4.4, and the provisioned copy was missing. The message named the fix (`putnami install`), which provisioned Bun 1.4.5. No file changed.
- Cost: 1 turn, under 1 minute.
- Workaround: `putnami install`.
- Suggested fix: `--global` should upgrade the CLI only, or provision the locked toolchain before the workspace phase instead of failing.
