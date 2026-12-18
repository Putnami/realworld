# Frictions: RealWorld with Putnami TypeScript (canary)

CLI and packages: `putnami 0.7.2-20261218162135-a9356ad1d` (canary channel).

## F1: `putnami upgrade` in a fresh workspace warns about shell completions
- When: 16:37 UTC (turn ~5)
- Category: tooling
- What happened: right after `putnami init`, `putnami upgrade --channel canary` printed `! Shell completions: generate bash completion: fork/exec /home/user/realworld/implementations/putnami/.putnami/bin/putnami: no such file or directory`. The workspace has no `.putnami/bin/putnami` (no wrapper was written), so the upgrade tries to run a binary that does not exist. Harmless, but it reads like a failed step.
- Cost: under 1 minute, one check.
- Workaround: none needed; ignored it.
- Suggested fix: in a workspace without a pinned CLI, generate completions with the global CLI, or skip the step silently.

## F2: `hmacJwtStrategy` verifies HS256 tokens but nothing signs them
- When: 16:39 UTC (turn ~12)
- Category: missing-feature
- What happened: `doc/authentication.md` of `@putnami/application` documents `hmacJwtStrategy({ secret, scheme: 'Token' })`, which fits the RealWorld `Authorization: Token <jwt>` header exactly. But the package exports no function to issue such a token (only RS256/ES256 keyring helpers under `src/security/keyring`). An app that verifies its own HS256 tokens must also mint them at login.
- Cost: ~2 minutes searching the docs and the type declarations.
- Workaround: sign HS256 tokens by hand with WebCrypto (`crypto.subtle` HMAC), about 15 lines.
- Suggested fix: export a `signHmacJwt(claims, { secret, expiresIn })` beside `hmacJwtStrategy`, and show it in the authentication guide.

## F3: `options.generate.assets` refuses a file outside the workspace, but accepts it through a symlink
- When: 16:43 UTC (turn ~30)
- Category: missing-feature
- What happened: the shared theme lives in the repository at `assets/theme/styles.css`, three levels above the workspace (`implementations/putnami/`). Following `doc/static-files.md`, `putnami.json` named it `../../../assets/theme/styles.css`; the build failed with `options.generate.assets source "../../../assets/theme/styles.css" resolves outside the workspace (...); move the file into the workspace, or name it from the workspace root with a leading /`. The message is clear, but neither suggestion fits a workspace nested in a larger repository whose files it must serve unchanged. A symlink inside the workspace (`shared-assets -> ../../assets`) named as `/shared-assets/theme/styles.css` is accepted, so the guard checks the lexical path only.
- Cost: 1 turn, ~1 minute.
- Workaround: the `shared-assets` symlink at the workspace root.
- Suggested fix: allow a source outside the workspace when it stays inside the Git repository, or document the symlink as the supported way (and decide whether the guard should resolve symlinks).

## F4: the 401 that `.secure()` answers cannot be reshaped through `onError`
- When: 16:44 UTC (turn ~35)
- Category: missing-feature
- What happened: RealWorld wants `401 {"errors":{"token":["is missing"]}}`. `doc/endpoint-builder.md` shows how to reshape a 400 into a RealWorld 422 in the global `onError` of `http()`, so I did the same for `UnauthorizedException`. It never fired: `.secure()` answers `{"error":"Unauthorized"}` itself without throwing, and neither `doc/security.md` nor the `SecurityOptions` type offers a hook for the refusal body.
- Cost: 2 turns, ~3 minutes.
- Workaround: an app middleware after `authenticate()` that rewrites any `/api` 401 response into the RealWorld body, skipping the 401s my own `onError` produced (tracked in a `WeakSet`, since the login's `credentials invalid` is also a 401).
- Suggested fix: route `.secure()` refusals through `onError` as an `UnauthorizedException` / `ForbiddenException`, or add an `onDenied(ctx, reason)` option to `http()` or `authenticate()`; document which errors reach `onError`.
