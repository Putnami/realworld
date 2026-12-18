# Frictions: Putnami modular monolith (canary rerun)

CLI `putnami 0.7.2-20261218162135-a9356ad1d` (canary). Times are UTC.

## F1: framework packages resolve to `latest` although the workspace was initialised on canary
- When: 16:37 (turn ~12)
- Category: tooling
- What happened: `putnami init --channel canary` then `putnami projects create ... --template typescript-web-database` and `putnami install` wrote a root `package.json` catalog with `"@putnami/*": "latest"` and installed `@putnami/web@0.7.1` etc. The template itself also came from 0.7.1 (`✓ typescript-web-database@0.7.1`). The `putnami upgrade --channel canary` run right after init said "No deps-upgrade jobs matched", because no project existed yet. Only a second `putnami upgrade --channel canary`, after the projects were created, pinned the catalog to `0.7.2-…` canary builds.
- Cost: 2 turns, 2 minutes
- Workaround: ran `putnami upgrade --channel canary` again once the projects existed.
- Suggested fix: record the init channel in the workspace and resolve the catalog on it when a project is created (or have `projects create --channel` default to the workspace channel); at least print the resolved versions after install.

## F2: `putnami upgrade` in a workspace warns about a missing local binary for shell completions
- When: 16:38 (turn ~12)
- Category: tooling
- What happened: `! Shell completions: generate bash completion: fork/exec .../putnami-modular/.putnami/bin/putnami: no such file or directory`. The global upgrade had refreshed completions fine.
- Cost: none beyond reading it
- Workaround: ignored.
- Suggested fix: generate completions with the running executable, not a workspace-local path that does not exist.

## F3: `putnami context pack --project <p>` does not print the `AI.md` paths that `AGENTS.md` promises
- When: 16:38 (turn ~11)
- Category: doc
- What happened: the workspace `AGENTS.md` says the command "prints the path of the `AI.md` of each `@putnami/*` package the project depends on, with token estimates". Run before install it printed only `main.ts`, the project `AGENTS.md` and `README.md`, with `tests.absenceReason: unsupported-project-type`.
- Cost: 1 turn
- Workaround: listed `node_modules/@putnami/*/AI.md` and `doc/` by hand.
- Suggested fix: list the packages' guides (or say that they appear after `putnami install`).

## F4: every command repeats a `workspace.declared_edge` warning for each project dependency declared ahead of its import
- When: 16:41 (turn ~40)
- Category: tooling
- What happened: after `putnami deps add identity --projects profiles` (and the other edges of the planned graph), every following `putnami` command printed one warning per edge, twice per command (before and after setup): "profiles declares a dependency on identity in its own language manifest that no import and no declared file input of its own backs ... remove it from that manifest; `putnami deps prune` does so". Declaring the graph first and coding second is the natural order in a modular build; the warning tells you to delete the edges you just added, and buries the real output (about 30 lines before `putnami test` output).
- Cost: 1 turn reading it, and noise on every command until the imports existed
- Workaround: ignored until each domain imported its dependencies.
- Suggested fix: print it once per command (not before and after setup), and not for an edge `deps add` wrote in the last minutes or for a project with no source yet; say "declared but not imported yet".

## F5: `hmacJwtStrategy` verifies HS256 tokens but nothing signs them
- When: 16:41 (turn ~38)
- Category: missing-feature
- What happened: `doc/authentication.md` shows `hmacJwtStrategy({ secret, scheme: 'Token' })` for "an existing API that sends `Authorization: Token <jwt>`", which is RealWorld exactly, but no exported function signs such a token (searched the `.d.ts` files for `sign*`/`*Jwt*`: only `bearerJwtStrategy`, `hmacJwtStrategy`, `decodeJwtHeader`).
- Cost: 1 turn, 3 minutes
- Workaround: 30 lines of `node:crypto` HMAC signing (and verification for the cookie) in `identity/src/token.service.ts`.
- Suggested fix: export `signHmacJwt(claims, { secret, expiresIn })` next to the strategy.

## F6: the theme files live outside the nested workspace and `options.generate.assets` refuses them
- When: 16:41 (turn ~36)
- Category: convention
- What happened: `doc/static-files.md` copies files with `options.generate.assets`, but "a `from` outside the workspace ... fail[s] the build". The workspace is `implementations/putnami-modular/`, the theme is `assets/theme/styles.css` of the enclosing repository.
- Cost: 1 turn
- Workaround: copied `styles.css` and `default-avatar.svg` into `apps/conduit/public/`.
- Suggested fix: allow a `from` inside the enclosing Git repository, or say how a nested workspace reaches shared repository files.

## F7: `redirect()` throws, so a redirect built ahead of the work silently skips it
- When: 16:57 (turn ~95)
- Category: convention
- What happened: in the article page action I wrote `const back = redirect(`/article/${slug}`, 303);` before a `switch` that favorites, follows or comments, then `return back;` in each branch. Every post answered `303` and changed nothing: `redirect()` throws on the spot (as `doc/forms-and-actions.md` says in one line), while every example writes `return redirect('/', 303)`, which reads as building a value. No error, no log: the 303 looked like success, and the E2E failures (comments never appear) pointed elsewhere.
- Cost: 5 turns, 6 minutes (curl reproduction, browser trace, a debug log in the action)
- Workaround: `const back = () => redirect(...)`.
- Suggested fix: make `redirect()` return the response it throws (and document `throw redirect()` as the throwing form), or name the throwing form `throwRedirect()`; the examples should `throw redirect(...)` if it throws.

## F8: the default page CSP blocks the RealWorld theme's icon stylesheet, which surfaced as "element is not visible"
- When: 16:59 (turn ~100)
- Category: error-message
- What happened: `react()` sends a self-only `Content-Security-Policy` by default. The templates of the spec load Ionicons and Google Fonts from CDNs, so the icons had no font and zero size; Playwright then failed `click` on `span.mod-options i.ion-trash-a` and `.tag-pill i` with "element is not visible". The browser console named the CSP, but nothing on the server or in the build did. The same policy blocked my inline `<script>` and any avatar image on another host.
- Cost: 2 turns, 4 minutes
- Workaround: `react({ securityHeaders: { contentSecurityPolicy } })` with the two CDNs in `style-src`/`font-src` and `https:` in `img-src` (documented in `@putnami/web` `doc/configuration.md`); the debug script moved to `public/conduit-debug.js`.
- Suggested fix: warn in development when a page renders a `<Style href>`/`<Script src>` or a literal inline `<script>` that the active policy blocks.

## F9: the compiled executable is not self-contained and its path is not printed
- When: 17:00 (turn ~106)
- Category: doc
- What happened: `putnami build --projects conduit --types --compile` printed `conduit build~compile done` and no path. The executable is `.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64` (found with `find -newer`). Started from another directory, every static file and client bundle answered `500` with `ENOENT ... /tmp/.gen/public/styles.css`: the executable reads the client assets from `.gen/public` under its working directory. `doc/build.md` says so for the image (`--image` stages `.gen/public` beside the executable), not for `--compile` alone.
- Cost: 3 turns, 4 minutes
- Workaround: run the executable from `apps/conduit/`, where the build left `.gen/public`.
- Suggested fix: print the executable's path at the end of a `--compile` build; resolve `.gen/public` beside the executable (or embed the assets) and fail at startup, not per request, when the folder is missing.

## F10: the test type-check reads `playwright.config.ts` although the project's tsconfig `include` leaves it out
- When: 17:04 (turn ~112)
- Category: tooling
- What happened: `putnami test --projects conduit` failed in `test~types` with `playwright.config.ts:5 ... index signature` and `../../../../specs/e2e/playwright.base.ts:1: Cannot find module '@playwright/test'`. The tsconfig's `include` lists only `src/` and `test/`; adding `"exclude": ["playwright.config.ts"]` changed nothing. The E2E config has to sit in the implementation and import the shared base from `specs/e2e/`, a folder with no `node_modules`.
- Cost: 3 turns, 4 minutes
- Workaround: `compilerOptions.paths: { "@playwright/test": ["./node_modules/@playwright/test"] }` in the app's tsconfig, so the file type-checks.
- Suggested fix: honor the tsconfig `include`/`exclude` in `test~types`, or document which files it checks and how to leave one out.

## F11: `putnami lint` rewrites files, a vendored stylesheet included
- When: 17:05 (turn ~116)
- Category: tooling
- What happened: the first `putnami lint` ran the formatter in write mode ("lint --fix rewrote 2 files in articles; review the change and commit it") and reformatted `apps/conduit/public/styles.css`, the RealWorld theme copied byte for byte (1310 lines changed), then failed on its `!important` rules. A check command that edits the tree, vendored files included, is a surprise.
- Cost: 2 turns, 3 minutes
- Workaround: restored the file and added `"includes": ["**", "!**/public"]` to `biome.json`.
- Suggested fix: leave `public/` (static assets) out of the default Biome scope, and keep `lint` read-only unless `--fix` is given, or say on the first line that it writes.

## F12: no rule says which project may depend on which, and `deps add` writes a cycle before refusing it
- When: 17:08 (turn ~124)
- Category: missing-feature
- What happened: the brief asks to enforce the domain boundaries with what the workspace offers. What holds: an import of a project that is not declared fails to resolve (`Cannot find module 'comments'`, isolated installs), a deep import fails once each domain's `package.json` has `"exports": {".": "./src/index.ts"}`, and repositories are `visibility: 'private'` in their module. What is missing: a rule on the allowed edges (tags exist, `putnami projects tag`, but nothing reads them as constraints, as Nx's module boundaries do), so `putnami deps add comments --projects profiles` is accepted. It edits the manifest, then warns "dependency cycle detected: /domains/articles → /domains/profiles → /domains/comments → /domains/articles" and leaves the workspace index stale until the edge is removed by hand. The docs index (putnami.dev/llms.txt) has "Architecture rules" only for ArchUnit, deptrac and import-linter reports.
- Cost: 4 turns, 5 minutes to find out
- Workaround: `exports` in each domain manifest, declared edges only, private repositories; the allowed graph is written in `REPORT.md`, not checked.
- Suggested fix: refuse a `deps add` that closes a cycle before editing the manifest; add a tag-based dependency rule (`"dependsOn": { "domain": ["domain", "kernel"] }`) that `putnami lint` checks.

## E1: a repository method named `exists` clashes with the base `Repository.exists`
- When: 17:09 (turn ~150)
- Category: convention
- What happened: `BookmarksRepository.exists(userId, articleId)` failed the type-check: "Property 'exists' ... is not assignable to the same property in base type 'Repository<...>'" and "must have an 'override' modifier". The base class has `exists(keys)`. The message was clear.
- Cost: 1 turn, 1 minute
- Workaround: renamed it `isBookmarked`.
- Suggested fix: none needed beyond the `AI.md` table, which lists `exists`; a custom repository could note which names the base class takes.

## E2: `--impacted` selects every project when the repository has no trunk ref
- When: 17:10 (turn ~154)
- Category: tooling
- What happened: `putnami lint,test,build --impacted --dry-run` printed "could not compute the change set (resolve git baseline: no explicit baseline, origin/HEAD, origin/main, origin/master, local main/master, or usable upstream tracking ref was found ...) — selecting EVERY project". This fork's default branch is not `main` and the work branch tracks itself. The message names the fix: `--baseline HEAD` then selected 2 projects (bookmarks, conduit) and 5 dependency builds.
- Cost: 1 turn
- Workaround: `--baseline HEAD` before committing.
- Suggested fix: for uncommitted work, default to `HEAD` when no trunk is found, which is what "before you commit" means.

## E3: the dry run cannot say which tasks the cache will serve
- When: 17:10 (turn ~155)
- Category: tooling
- What happened: of the 35 planned jobs, the dry run marked 31 `UNKNOWN: depends on bookmarks lint~check` (or "on the build stamps this run rewrites first") and 4 `NO-CACHE`; the real run then served 5 from the cache (the upstream domains' `build~generate`). The AGENTS.md promises the dry run shows "which of its tasks the cache serves".
- Cost: none (information only)
- Workaround: read the cache line of the real run.
- Suggested fix: compute the keys of tasks whose inputs do not depend on a task of the run (the upstream `generate` steps here) and mark them `CACHED`.
