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
