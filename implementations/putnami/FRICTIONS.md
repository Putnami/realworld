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

## F5: the default Content-Security-Policy blocks the RealWorld head links, and the page only shows it in the browser
- When: 16:55 UTC (turn ~60)
- Category: convention
- What happened: the templates load Ionicons from cdnjs and the fonts from Google Fonts, and avatars are any `https` image. `react()` sends a strict CSP by default (`style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'`), so those stylesheets and every external avatar were silently blocked. It surfaced as E2E failures: without the icon font, the empty `<i class="ion-close-round">` and `<i class="ion-trash-a">` had no size, so Playwright could not click them. The default is documented in `doc/configuration.md` of `@putnami/web`, but nothing at build or serve time says that a `<Style href>` to another origin will be refused by the app's own policy.
- Cost: 1 E2E run (3 minutes) plus 2 turns.
- Workaround: `react({ securityHeaders: { contentSecurityPolicy } })` with the two CDNs in `style-src`/`font-src` and `https:` in `img-src`; a CSS min-size for icon-only controls.
- Suggested fix: warn in development when a rendered `<Style href>`, `<Script src>` or `<HeaderLink>` names an origin the page's own CSP refuses.

## F6: the shared E2E suite cannot resolve `@playwright/test` from a Putnami workspace
- When: 16:52 UTC (turn ~55)
- Category: environment
- What happened: the spec files live in `specs/e2e/` outside the workspace and import `@playwright/test`. The container only has a global `playwright` package. `putnami deps add @playwright/test@1.63.0 --dev --projects conduit` installs it under `conduit/node_modules`, which Node's resolution does not reach from `specs/e2e/`.
- Cost: 1 turn, ~2 minutes.
- Workaround: run the suite with `NODE_PATH=conduit/node_modules node conduit/node_modules/@playwright/test/cli.js test -c conduit/playwright.config.ts`.
- Suggested fix: none for Putnami; the experiment brief could say how the suite is expected to resolve its dependency.

## F7: `putnami test` type-checks a file outside the project's `tsconfig.json` includes
- When: 17:00 UTC (turn ~70)
- Category: tooling
- What happened: `conduit/playwright.config.ts` (the E2E config the brief asks for) imports `specs/e2e/playwright.base.ts`. The project's `tsconfig.json` includes only `src/` and `test/`, yet `putnami test --projects conduit` failed in `test~types` with `../../../specs/e2e/playwright.base.ts:1: error: Cannot find module '@playwright/test'`: the task checks every TypeScript file of the project, not the tsconfig's set.
- Cost: 1 turn, ~1 minute.
- Workaround: moved `playwright.config.ts` to the workspace root, outside every project.
- Suggested fix: honour the project's `tsconfig.json` `include`, or name the files the types task checks in its error.
