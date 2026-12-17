# Frictions — Putnami TypeScript run

## F1: `putnami init` creates a nested git repository inside an existing repository
- When: 2026-12-17 22:05 UTC (turn ~4)
- Category: tooling
- What happened: `putnami init conduit --template typescript-web-database`, run in `implementations/putnami/` (an empty folder inside the already-initialized `realworld` git repository), ran `git init` there. The parent repo then sees `implementations/putnami` as an embedded repository (gitlink) instead of plain files. The command output does not mention it, and `putnami help init` has no flag to skip it.
- Cost: 1 turn, ~1 minute (noticed by chance in `ls -la`), plus the cleanup. Until it is removed, the parent repository cannot `git add` the folder (`'implementations/putnami/' does not have a commit checked out`), so no milestone could be committed, and `putnami lint,test,build --impacted` cannot compute a change set (it resolves its baseline in the empty nested repository and falls back to every project).
- Workaround: delete `implementations/putnami/.git` (no commits in it).
- Suggested fix: detect an enclosing git work tree (`git rev-parse --show-toplevel`) and skip `git init` there, or at least print that a repository was created and offer `--no-git`.

## F2: The `#global-error-handler-onerror` anchor in the endpoint-builder guide points nowhere
- When: 2026-12-17 22:08 UTC (turn ~20)
- Category: doc
- What happened: `doc/endpoint-builder.md` ("Error Handling") sends the reader to the global `onError` of `http()` at `http-server.md#global-error-handler-onerror`; `http-server.md` has no such section (grep finds no `onError` heading there). The signature `(error, ctx) => unknown` and "return a value to use as the response body" were only in `src/http/server.config.d.ts`.
- Cost: 1 turn, ~2 minutes.
- Workaround: read the `.d.ts` of `HttpServerConfig`.
- Suggested fix: add the `onError` section to `http-server.md`, including how to set the status (returning an `HttpResponse` from `json(..., { status })`).

## F3: No documented way to serve a file from outside the project (`options.generate.assets`)
- When: 2026-12-17 22:09 UTC (turn ~22)
- Category: doc
- What happened: the brief wants the shared theme `assets/theme/styles.css` (outside the workspace) served at `/styles.css`. `doc/static-files.md` says to copy an outside folder into `.gen/public/` "with `options.generate.assets`" but never shows its shape; `doc/generate.md` and `api-reference.md` only show `GenerateResult.assets?: Record<string, string>`; the project JSON schema at putnami.dev has `build.assets: [{ from }]` ("should trigger rebuild"), which is something else.
- Cost: 3 turns, ~4 minutes.
- Workaround: vendored copies of `styles.css` and `default-avatar.svg` in `conduit/public/`.
- Suggested fix: document `options.generate.assets` with an example (`{ "<dest>": "<source>" }`?) in `static-files.md`, and list it in the project JSON schema.

## F4: Authentication: no HS256 / custom-scheme token support; `authenticate()` is undocumented in the guides
- When: 2026-12-17 22:06 UTC (turn ~10)
- Category: missing-feature
- What happened: RealWorld uses `Authorization: Token <jwt>` with self-issued HS256 tokens. `security.md` explains `.secure()` only on top of the OAuth plugin's identity resolver; `bearerJwtStrategy()` verifies RS256 tokens through an OAuth JWKS. `authenticate({ anyOf: [strategy] })` and the `AuthStrategy` type are mentioned once in passing (`http-server.md`, "authenticate() with its strategies") and documented only in `src/security/identity-resolver.middleware.d.ts`. There is no helper to issue a token.
- Cost: 5 turns, ~6 minutes of reading `.d.ts` files.
- Workaround: an HS256 signer/verifier on `node:crypto` (40 lines) and a custom `AuthStrategy` that reads `Token`/`Bearer` or the session cookie.
- Suggested fix: a "Custom authentication" section in `security.md` with `authenticate()` + a custom `AuthStrategy`, and an HS256 `signToken`/`verifyToken` pair (or a `jwtStrategy({ secret, scheme })`).

## F5: Hurl 7.1.0, the version the brief names, cannot parse the current Hurl suite
- When: 2026-12-17 22:10 UTC (turn ~30)
- Category: spec
- What happened: `HOST=... specs/api/run-api-tests-hurl.sh` with Hurl 7.1.0 fails every file with `error: Invalid JSONPath` on `jsonpath "$[?count($.*) == 1]" exists`, the assertion the spec added in commit 4248dbe ("no additional keys"). The RFC 9535 `count()` function needs a newer Hurl. With Hurl 8.0.0 (same release URL pattern) the suite parses and runs.
- Cost: 3 turns, ~3 minutes.
- Workaround: Hurl 8.0.0 in `~/.local/bin`.
- Suggested fix: the spec repository should pin the minimum Hurl version (8.0.0) in `specs/api/README.md` and `run-api-tests-hurl.sh` (check `hurl --version`), and the brief should name it. Not a framework issue.

## F6: `putnami build` fails each time a route is added, because `schema/http-routes.json` changed
- When: 2026-12-17 22:16 UTC (turn ~50)
- Category: tooling
- What happened: after adding pages, `putnami build --projects conduit` failed with `error: generated output "httpRoutes" at conduit/schema/http-routes.json differs from the bytes present before the task ran: 0 added, 0 removed, 1 changed; changed . — the worktree now holds the regenerated files; commit them`. Running the same command again succeeds (from cache). The drift check is right for CI, but locally it turns every route change into a failed build plus a rerun.
- Cost: 1 turn, ~1 minute.
- Workaround: run the build a second time.
- Suggested fix: fail on drift only in CI or with `--fail-on-drift` (the flag exists), and only warn locally; or say "rerun" in the message.

## F7: `<Style href="...">` renders `<style href="...">`, which loads nothing
- When: 2026-12-17 22:17 UTC (turn ~53)
- Category: doc
- What happened: `doc/document-management.md` ("Stylesheets") shows `<Style href="/styles.css" />` to add a stylesheet. Server-rendered, it produced `<style href="/styles.css"></style>` in `<head>`: an empty style element, so the theme was not applied. The guide's other way, `documentHelper().addLink()` in a `useEffect`, runs only in the browser, after the first paint.
- Cost: 2 turns, ~3 minutes.
- Workaround: React 19's own `<link rel="stylesheet" href="..." precedence="default" />` in the layout, which React hoists into `<head>` during SSR.
- Suggested fix: make `<Style href>` render `<link rel="stylesheet">`, or fix the guide to show the React 19 `<link precedence>` form.

## F8: `putnami deps add` cannot add a development dependency
- When: 2026-12-17 22:19 UTC (turn ~60)
- Category: missing-feature
- What happened: `putnami deps add @playwright/test@1.63.0 --dev --projects conduit` → `unknown flag --dev for putnami deps add (Accepted: --dry-run, --projects, --no-cache)`. The workspace rules forbid `bun add -d`.
- Cost: 2 turns, ~2 minutes.
- Workaround: `putnami deps add` (which writes `dependencies`), then moved the entry to `devDependencies` by hand and ran `putnami install`.
- Suggested fix: `putnami deps add --dev` (and `--peer`), mapped to each extension's manifest.

## F9: The brief's Hurl command appends `/api` twice
- When: 2026-12-17 22:23 UTC (turn ~75)
- Category: spec
- What happened: the brief says `HOST=http://localhost:<port>/api specs/api/run-api-tests-hurl.sh`, and `CLAUDE.md` of the spec hub says the same, but every Hurl request is `{{host}}/api/...`: with that `HOST`, requests go to `/api/api/users`. The suite passes with `HOST=http://localhost:<port>`.
- Cost: none in practice (read the Hurl files before running), noted for the comparison.
- Workaround: `HOST=http://localhost:3000`.
- Suggested fix: fix the documented `HOST` value (or strip a trailing `/api` in the script).

## E1: `--impacted` finds no baseline on a work branch, and its dry run cannot say what the cache will serve
- When: 2026-12-17 22:28 UTC (evolution, turn ~3)
- Category: tooling
- What happened: `putnami lint,test,build --impacted --dry-run`, the command `AGENTS.md` asks for before declaring work complete, printed `--impacted could not compute the change set (resolve git baseline: no explicit baseline, origin/HEAD, origin/main, origin/master, local main/master, or usable upstream tracking ref was found (a branch is never measured against itself))` and selected every project: the clone only has the `work/*` branches, and the branch's own upstream is refused as a baseline. With `--baseline origin/work/adoring-thompson-4y8k45-putnami` it diffed correctly, but the plan still showed 11 of 14 tasks as `UNKNOWN: depends on the build stamps this run rewrites first`, so the dry run did not answer "what will re-run". The real run then reported `12 miss` and a useful change summary (`20 files +550 -13`).
- Cost: 2 turns, ~2 minutes.
- Workaround: `--baseline origin/<base or pushed branch>`.
- Suggested fix: fall back to the merge base with the remote branch a PR targets (or the upstream's last pushed commit) before giving up; say which tasks will run for sure (the changed project's) instead of `UNKNOWN` for all downstream tasks.

## E2: `putnami lint` reformats source files in place
- When: 2026-12-17 22:28 UTC (evolution, turn ~4)
- Category: convention
- What happened: `lint~format` rewrote `src/app/article/[slug]/page.tsx` (it broke a one-line parameter list onto several lines) as part of `putnami lint,test,build`. A scripted edit I made right after matched only half of the old text, and the type-check then failed with `Cannot find name 'testId'`. Nothing in the output says which files the format step changed.
- Cost: 1 turn, ~1 minute.
- Workaround: re-read the file and edit it again.
- Suggested fix: list the files `lint~format` rewrote, or offer a check-only mode for `lint` (format on `--fix`).
