# Frictions: RealWorld with Putnami TypeScript (0.7.2 canary)

CLI `putnami 0.7.2-20261218123356-e1086d477`; workspace extensions
`@putnami/typescript` and `@putnami/dev` at the same version; template
`typescript-web-database@0.7.2-20261218102830-d5957e2f4`; `@putnami/application`,
`@putnami/database`, `@putnami/runtime` and `@putnami/web` at
`0.7.2-20261218123356-e1086d477`.

## F1: `putnami upgrade` inside the workspace reports a shell-completions error
- When: 13:58 UTC (turn ~5)
- Category: tooling
- What happened: right after `putnami init`, `putnami upgrade --channel canary` in the workspace printed `! Shell completions: generate bash completion: fork/exec /home/user/realworld/implementations/putnami/.putnami/bin/putnami: no such file or directory`. The workspace has no `.putnami/bin/putnami` (no `putnamiw` either); the global CLI lives in `~/.putnami/bin`. The rest of the upgrade succeeded and pinned nothing new.
- Cost: under 1 turn (checked that nothing else failed)
- Workaround: none needed; ignored it.
- Suggested fix: resolve the completion generator from the running executable (`os.Executable()`), not from a workspace-local path that only exists with a wrapper.

## F2: no helper issues the HS256 token that `hmacJwtStrategy` verifies
- When: 14:00 UTC (turn ~25)
- Category: missing-feature
- What happened: `doc/authentication.md` documents `hmacJwtStrategy({ secret, scheme: 'Token' })` for exactly the RealWorld case (an API that sends `Authorization: Token <jwt>`), but neither the guide nor the package exports say how to sign such a token: the `.d.ts` exports `verifyJwt`, `verifyJwtES`, `signCookieValue`, `generateSigningKey`, nothing that signs an HS256 JWT. An app that verifies its own tokens must also issue them.
- Cost: 1 turn (grepped the exports and docs)
- Workaround: wrote a 20-line HS256 signer with `node:crypto` `createHmac`.
- Suggested fix: export `signHmacJwt({ secret, claims, expiresIn })` next to `hmacJwtStrategy`, and show it in the quick start of `authentication.md`.

## F3: `useTxConnection()` is shown without arguments but takes two
- When: 14:03 UTC (turn ~45)
- Category: doc
- What happened: `@putnami/database` `doc/advanced-queries.md` says "Outside a repository — use `useTxConnection()`", and the type is `useTxConnection(dbName: string | undefined, mode: 'read' | 'write')`. The first build failed with `conduit/src/server/db.ts:4: error: Expected 2 arguments, but got 0.` The code sample below the sentence does pass `(undefined, 'read')`, so the error was quick to fix.
- Cost: 1 turn, 1 minute
- Workaround: `useTxConnection(undefined, 'write')`.
- Suggested fix: give both parameters defaults (`undefined`, `'write'`), or write the call with its arguments in the prose.

## F4: the 401 that `.secure()` answers cannot be reshaped
- When: 14:04 UTC (turn ~48)
- Category: missing-feature
- What happened: RealWorld wants `401 {"errors":{"token":["is missing"]}}`. With `.secure()` on an endpoint and a global `http({ onError })` that maps `UnauthorizedException`, the answer stayed `{"error":"Unauthorized"}`: the refusal is written by the framework, not thrown through `onError`. `doc/http-server.md` lists "authentication refusals" among the answers only `problemDetails` reshapes; `doc/security.md` and `doc/authentication.md` say nothing about the body of the refusal. The body of a 422 has a documented `onError` recipe, the body of a 401 has none.
- Cost: 2 turns, 2 minutes
- Workaround: dropped `.secure()` and wrote a `userId(ctx)` helper that throws the RealWorld 401 when `authenticate()` resolved no principal.
- Suggested fix: route the `.secure()` refusal through `onError` as an `UnauthorizedException` / `ForbiddenException` (or accept an `onDenied` option in `.secure()`), and document how to change its body next to the 422 recipe.

## F5: `putnami serve` no longer answers on the app's port
- When: 14:04 UTC (turn ~42)
- Category: tooling
- What happened: `putnami serve conduit` now starts a "system" index on `http://localhost:3000/` (an HTML table of members) and the app itself on `http://conduit.localhost:3000/` and a random port (`http://127.0.0.1:27071`). `curl localhost:3000/api/tags` answered the index page. The serve log says so, but nothing in the project's README or AGENTS.md (which say `putnami serve conduit` runs it) mentions the name-based address.
- Cost: 1 turn
- Workaround: pointed Hurl at `HOST=http://conduit.localhost:3000`; curl, Hurl and Chromium resolve `*.localhost` to loopback.
- Suggested fix: mention the `<project>.localhost` address in the template README and in the `putnami serve` help, or serve a single-member system directly on the port.

## F6: `options.generate.assets` refuses the shared theme outside the workspace
- When: 14:06 UTC (turn ~52)
- Category: convention
- What happened: the brief asks for `assets/theme/styles.css` of the repository at `/styles.css`. `doc/static-files.md` shows exactly that entry (`{ "from": "/assets/theme/styles.css", "to": "public/styles.css" }`), but the workspace root is `implementations/putnami/`, two levels under the file. `"from": "../../../assets/theme/styles.css"` failed the build: `options.generate.assets source "../../../assets/theme/styles.css" resolves outside the workspace (/home/user/realworld/assets/theme/styles.css); move the file into the workspace, or name it from the workspace root with a leading /`. The message is clear; the limit is deliberate (the cache key reads only workspace files).
- Cost: 1 turn
- Workaround: copied `styles.css` and `default-avatar.svg` into `conduit/public/` (vendored copies, served by `staticFiles()`).
- Suggested fix: none needed for the framework; the guide could say in one line that `from` cannot leave the workspace, before the example that suggests a repository-level `assets/` folder.

## F7: an action that returns a web `Response` answers `{}`
- When: 14:21 UTC (turn ~75)
- Category: error-message
- What happened: to sign in from a form, the login action must set the session cookie and redirect. `@putnami/web` `doc/data-loading.md` says a redirect "the loader throws, as `redirect()` does, an `HttpResponse` or a web `Response`, keeps every header it carries, a `Set-Cookie` included". The action returned `new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': ... } })`. The browser got `200 application/json` with the body `{}`: the `Response` was serialized as action data. Every E2E test that registers timed out on `waitForURL('/')` with the page showing `{}`; finding it took a curl replay of the form post (with the CSRF cookie copied by hand, since curl drops the `Secure` `_csrf` cookie on `http://`).
- Cost: 4 turns, about 12 minutes (one full E2E run of 10 minutes was lost to it before the first failure was read)
- Workaround: `throw new HttpResponse(undefined, { status: 303, headers: { Location, 'Set-Cookie' } })`; `redirect()` itself is typed `never` and throws.
- Suggested fix: treat a returned `Response` / `HttpResponse` from `action()` as the answer, as an `endpoint()` does, or reject it at type level (an action's return type that excludes `Response`); and say in `doc/forms-and-actions.md` how an action sets a cookie.

## F8: the `<project>.localhost` address of `putnami serve` does not resolve in Node
- When: 14:25 UTC (turn ~80)
- Category: tooling
- What happened: following F5, the E2E suite ran with `BASE_URL=http://conduit.localhost:3000` and `API_BASE=http://conduit.localhost:3000/api`. Chromium resolved the name, but the Playwright request context (Node) did not: `apiRequestContext.post: getaddrinfo ENOTFOUND conduit.localhost`, so 26 tests that set up users through the API failed. Node's resolver does not map `*.localhost` to loopback.
- Cost: 2 turns, about 3 minutes (one full E2E run)
- Workaround: pointed both URLs at the member's own address, `http://localhost:27071`, read from the serve index page.
- Suggested fix: print the member's loopback address first in the serve output (it is the one every client resolves), or let `putnami serve --port` pin the member's port when the system has a single member.

## F9: `putnami lint` rewrites files by default, vendored assets included
- When: 14:27 UTC (turn ~84)
- Category: tooling
- What happened: the first `putnami lint --projects conduit` applied fixes without being asked (`--fix` is on by default outside CI) and rewrote 18 files, among them the vendored copies of the RealWorld theme, `conduit/public/styles.css` (merged duplicate properties, reformatted) and `conduit/public/default-avatar.svg` (re-indented). It also failed on three errors in those two files, which are not the project's code. The summary names each rewritten file, so it was caught, but a theme that must stay byte-identical to the spec's was silently changed.
- Cost: 2 turns, 2 minutes
- Workaround: restored both files from `assets/` and excluded `**/public` (and the Playwright output) in the workspace `biome.json` `files.includes`.
- Suggested fix: leave a project's `public/` (static assets the app serves as they are) out of lint by default, or at least out of `--fix`.

## F10: `putnami test` type-checks a `playwright.config.ts` that `tsconfig.json` leaves out
- When: 14:29 UTC (turn ~88)
- Category: tooling
- What happened: the Playwright config lived in `conduit/playwright.config.ts` and imports `specs/e2e/playwright.base.ts` of the repository. The project's `tsconfig.json` includes only `src/**` and `test/**`, yet `putnami test --projects conduit` failed in `test~types`: `../../../specs/e2e/playwright.base.ts:1: error: Cannot find module '@playwright/test'` (the spec file sits outside the workspace, where no `node_modules` resolves it). Neither the output nor `--output=jsonl` says which file list the step type-checks or why that file joined it.
- Cost: 3 turns, 3 minutes
- Workaround: moved `playwright.config.ts` to the workspace root (`implementations/putnami/`), which is not a project; the suite runs with `NODE_PATH=conduit/node_modules` so the spec files resolve `@playwright/test`.
- Suggested fix: type-check exactly what the project's `tsconfig.json` includes, or print the root files the step adds and how to leave one out.

## F11: the executable started from the workspace root answers 500 for every static file
- When: 14:28 UTC (turn ~93)
- Category: error-message
- What happened: started as `PORT=3000 ./.putnami/out/conduit/~build/compile/serve.bundled-linux-x64` from the workspace root, the production executable served pages and the API but answered `500` with an HTML error page for `/styles.css` and `/default-avatar.svg`; its log held `ENOENT: no such file or directory, open '/home/user/realworld/implementations/putnami/.gen/public/styles.css'`. The `putnami-build-for-production` skill does say "start it from the project directory, where a web app's client files are": my miss, but the executable gives no hint at startup that its static root does not exist.
- Cost: 2 turns, 2 minutes
- Workaround: `cd conduit && NODE_ENV=production PORT=3000 ../.putnami/out/conduit/~build/compile/serve.bundled-linux-x64`.
- Suggested fix: resolve `.gen/public` from the executable's own location (or embed it), or log one warning at startup when the static folder is missing, and answer 404 rather than 500 for a missing static file.

## F12: `--impacted` finds no baseline on a work branch
- When: 14:31 UTC (turn ~95)
- Category: tooling
- What happened: the workspace `AGENTS.md` asks for `putnami lint,test,build --impacted --enforce-coverage` before declaring work complete. On this branch it printed `--impacted could not compute the change set (resolve git baseline: no explicit baseline, origin/HEAD, origin/main, origin/master, local main/master, or usable upstream tracking ref was found (a branch is never measured against itself) ...) — selecting EVERY project`, then ran everything and passed. The repository's default branch is not named `main` or `master` here, and `origin/HEAD` is not set in this clone. The message is precise and the fallback is safe; with one project it cost nothing.
- Cost: none (one read of the message)
- Workaround: none needed (all projects ran).
- Suggested fix: try `git merge-base` with the remote's default branch as reported by `git ls-remote --symref origin HEAD` before giving up.

## Compared with the 0.7.1 run

The earlier run (CLI and packages `0.7.1`, 2026-12-17) logged its frictions in
`implementations/putnami/FRICTIONS.md` on branch
`work/adoring-thompson-4y8k45-putnami`. It was read only after both suites
passed here.

### Earlier frictions

| Earlier | Status in 0.7.2 canary | Evidence |
|---|---|---|
| F1: `putnami init` runs `git init` inside an enclosing repository | Gone | `implementations/putnami/` holds no `.git`; the first `git add` and commit of the workspace worked with no cleanup. |
| F2: the `#global-error-handler-onerror` anchor points nowhere | Gone | `application/doc/http-server.md` now has `### Global Error Handler (onError)` (line 932) with the `(error, ctx)` signature, and `endpoint-builder.md` shows a full `onError` recipe that answers `422 {"errors": {...}}`. |
| F3: `options.generate.assets` undocumented | Changed | `static-files.md` now documents it with the exact RealWorld example (`/assets/theme/styles.css` → `public/styles.css`) and a clear shape error. It still cannot read a file outside the workspace, which is where the theme lives in this repository: same workaround (vendored copies), but found in 1 turn instead of 3 (new F6). |
| F4: no HS256 or custom-scheme auth; `authenticate()` undocumented | Changed | New `application/doc/authentication.md` documents `authenticate()`, `hmacJwtStrategy({ secret, scheme: 'Token' })` (the RealWorld case, by name) and custom strategies: verification took 1 file instead of 5 turns of `.d.ts`. Still no helper to issue the token (new F2), and `.secure()`'s 401 body cannot be reshaped (new F4). |
| F5: Hurl 7.1.0 named by the brief cannot parse the suite | Gone (brief) | The brief now names Hurl 8.0.0; it parsed the suite on the first run. |
| F6: `putnami build` fails when `schema/http-routes.json` changes | Gone | Each route change now prints `warning: generated output "httpRoutes" ... differs ... commit them` and the build reports `5 succeeded`. |
| F7: `<Style href>` renders an empty `<style href>` | Gone | The layout uses `<Style href='/styles.css' />` as the guide shows; the page renders `<link rel="stylesheet" href="/styles.css"/>`. |
| F8: `putnami deps add` has no `--dev` | Gone | `putnami deps add @playwright/test@1.63.0 --dev --projects conduit` wrote `devDependencies` (`conduit devDependencies @playwright/test: - → catalog:`). |
| F9: the documented Hurl `HOST` appends `/api` twice | Gone in the brief, still in `CLAUDE.md` | The brief now says `HOST=http://localhost:<port>`; the spec hub's `CLAUDE.md` still shows `HOST=http://localhost:3000/api` (not a framework issue). |
| E1: `--impacted` finds no baseline on a work branch | Still there | Same message, every project selected (new F12). The dry run's `UNKNOWN` plan was not exercised in this run. |
| E2: `putnami lint` reformats files in place without saying which | Changed | It now names every rewritten file (`lint --fix rewrote 18 files in conduit; review the change and commit it`) and has `--no-fix`; it still fixes by default, and this time it rewrote the vendored theme (new F9). |

### New in this run

- F1: `putnami upgrade` in the workspace reports a shell-completions error (tooling, under 1 turn).
- F2: nothing issues the HS256 token `hmacJwtStrategy` verifies (missing-feature, 1 turn).
- F3: `useTxConnection()` shown without the two arguments it requires (doc, 1 turn).
- F4: the 401 of `.secure()` cannot be reshaped into the RealWorld body (missing-feature, 2 turns).
- F5: `putnami serve` answers a system index on `:3000` and the app on `conduit.localhost:3000` (tooling, 1 turn).
- F7: an action that returns a web `Response` answers `{}` (error-message, 4 turns and about 12 minutes: the costliest of the run).
- F8: `conduit.localhost` does not resolve in Node, so the E2E API setup failed (tooling, 2 turns).
- F10: `putnami test` type-checks a `playwright.config.ts` that `tsconfig.json` leaves out (tooling, 3 turns).
- F11: the executable started outside the project directory answers 500 for static files (error-message, 2 turns; the skill documents the right directory).
- F6, F9 and F12 are the changed or remaining forms of earlier F3, E2 and E1 above.

### Side by side

| | 0.7.1 run | 0.7.2 canary run |
|---|---|---|
| Hurl (unmodified, 8.0.0) | 157 / 157 requests, 13 / 13 files | 157 / 157 requests, 13 / 13 files (first full run) |
| E2E, `ssr` | 92 passed, 0 failed, 48 skipped | 92 passed, 0 failed, 48 skipped |
| Project tests | 7 / 7, 68% coverage | 4 / 4, 73.5% coverage |
| Lint, type-check, production build | pass | pass |
| Agent turns | 145 (session records) | about 110 (self-count; the session records hold the exact number) |
| Wall time | 22.9 min (session records) | about 37 min by the container clock, 13:58 to 14:35, of which about 10 min were one E2E run hung behind F7 |
| First page served | +2 min | +6 min (the template page), +11 min (the Conduit home page) |
| Hurl fully green | +7 min | +7 min |
| E2E fully green (production build) | +22 min | +33 min (+27 min on the development server) |
| Hand-written lines | ~2,330 | ~2,450 |
| Frictions from the framework or tooling | 7 (and 2 in the evolution) | 12 (3 of them the earlier F3, E1 and E2 in a changed form) |
| Frictions from the brief or spec | 2 | 0 |

The fixes since 0.7.1 removed most of the costly reading of the earlier run
(authentication, the `onError` recipe, `<Style>`, `--dev`, the build drift
failure): the API went green as fast with less reading. The time this run
lost went to new runtime behaviors met while building the frontend (F7, F8)
and to the serve layout change (F5), none of which the earlier run had.
