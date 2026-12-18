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
