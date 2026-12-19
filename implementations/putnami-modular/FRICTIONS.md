# Frictions: RealWorld, Putnami modular monolith (canary)

Each entry was written when it happened. Times are UTC, on 2026-12-19.

## F1: `provideRepository()` cannot make a repository private to its module
- When: 18:30 (turn ~30)
- Category: missing-feature
- What happened: the modular brief wants each domain's repositories to stay private to its module. `provideRepository(T, options?)` of `@putnami/database` only takes `{ scope }`, and providers are `public` by default, so a module that registers `provideRepository(UsersTable)` exports its repository to every sibling module. Nothing in `AI.md` or `doc/` shows a private repository.
- Cost: 1 turn, 3 minutes (reading `repository-di.d.ts` and the `Registration` type).
- Workaround: `.provide(repositoryToken(UsersTable), () => new Repository(UsersTable), { visibility: 'private' })` in each domain module.
- Suggested fix: accept `visibility` (and `tags`) in `provideRepository(T, options)`, and show a domain module with a private repository in `doc/repository.md`.

## F2: no exported verifier for the HS256 tokens `signHmacJwt` issues
- When: 18:30 (turn ~30)
- Category: missing-feature
- What happened: the API sends `Authorization: Token <jwt>`, which `hmacJwtStrategy({ scheme: 'Token' })` covers, but the server-rendered pages keep the same token in an httpOnly cookie. `hmacJwtStrategy` only reads the `Authorization` header, and the package exports `signHmacJwt` without its HS256 counterpart (`verifyJwt` is the OAuth RS/ES path and takes a `CryptoKey`). There is no cookie strategy either.
- Cost: 1 turn, 4 minutes.
- Workaround: a 20-line HS256 verifier in the `identity` domain (Web Crypto, constant-time compare), used by a custom `AuthStrategy` that reads the cookie.
- Suggested fix: export `verifyHmacJwt({ secret, token })`, or give `hmacJwtStrategy` a `cookie: '<name>'` source option.

## F3: `options.generate.assets` refuses a file outside the workspace
- When: 18:34 (turn ~45)
- Category: tooling
- What happened: the brief serves the spec hub's `assets/theme/styles.css` at `/styles.css`. The workspace lives in `implementations/putnami-modular/`, so the theme is outside it. `doc/static-files.md` shows `{ "from": "/assets/theme/styles.css", "to": "public/styles.css" }`, but `putnami build` fails: `options.generate.assets source "../../../../assets/theme/styles.css" resolves outside the workspace ... move the file into the workspace, or name it from the workspace root with a leading /`. A leading `/` is the workspace root, not the repository root.
- Cost: 1 turn, 2 minutes.
- Workaround: `apps/conduit/public/styles.css` and `public/default-avatar.svg` are symbolic links to the spec hub's files; the build follows them.
- Suggested fix: say in `doc/static-files.md` that sources must be inside the workspace, and suggest the symbolic link (or allow an explicit `allowOutsideWorkspace`) for a workspace nested in a larger repository.

## F4: no documented way for a plugin to resolve a provider at start
- When: 18:39 (turn ~70)
- Category: doc
- What happened: the demo seed (`johndoe` and a few articles) must run once the migrations are applied, through the domain services. A `Plugin`'s `start(owner: Module)` gets a `Module`, which has no `context`; only `Application` has `context.get(token)`. `doc/plugins.md` shows plugins that register routes, never one that uses a provider of the application. `owner.context.get(IdentityService)` failed the type-check: `Property 'context' does not exist on type 'Module'`.
- Cost: 2 turns, 4 minutes.
- Workaround: `if (owner instanceof Application) owner.context.get(IdentityService)` in the seed plugin, used at the root of the application.
- Suggested fix: a documented hook for "run this with these providers once the application has started" (for example `application().onStart([IdentityService], (identity) => ...)` or `.inject()` on a plugin), and a seed example in `doc/plugins.md` or `@putnami/database` `doc/migrations.md`.

## F5: the default page CSP blocks the theme's CDN stylesheets and external avatars, silently
- When: 18:43 (turn ~80)
- Category: convention
- What happened: three E2E tests could not click the trash and close icons (`<i class="ion-trash-a">`): "element is not visible". The pages' default `Content-Security-Policy` is `style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'`, so the Ionicons and Google Fonts stylesheets the RealWorld templates load were refused, the icons had no glyph and a zero size, and user avatars on https URLs could not load either. Nothing in the server log says a resource was refused; only the browser console does.
- Cost: 2 turns, 5 minutes.
- Workaround: `react({ securityHeaders: { contentSecurityPolicy } })` with the two CDNs in `style-src`/`font-src` and `https:` in `img-src`, plus a one-line style that gives `ion-*` icons a minimum size.
- Suggested fix: name the default policy in `@putnami/web` `AI.md` (it is only in `doc/configuration.md`), and in development log the CSP violations the browser reports (a `report-uri` the dev server collects).

## E1: on a feature branch, `--impacted` selects every project of a new workspace
- When: 18:57 (evolution, turn ~10)
- Category: tooling
- What happened: the evolution task asks for `putnami lint,test,build --impacted --dry-run` before the commit. On this branch the whole workspace is new relative to the trunk, so the default baseline ("feature branch: impacted vs trunk") selects all six projects (69 jobs), which says nothing about the change itself. The help names `--baseline`, but not that it is the way to see the impact of uncommitted work alone.
- Cost: 1 turn, 1 minute.
- Workaround: `--impacted --baseline HEAD`, which selects `bookmarks` and `conduit` and builds the four other domains as dependencies (33 jobs).
- Suggested fix: when every project is selected because the baseline predates the workspace, say so in the dry-run summary and suggest `--baseline HEAD` for the uncommitted change.

## F6: the compiled executable's path is not printed (written after the fact)
- When: 18:44 (turn ~95); logged at 19:01, while comparing with the earlier runs, because I had not written it down when it happened
- Category: tooling
- What happened: `putnami build --projects conduit --types --compile` ended with `conduit build~compile done` and no path; `dist/` does not exist in a workspace. I found `.putnami/out/apps/conduit/~build/compile/serve.bundled-linux-x64` with `find -newer`, then read in the `putnami-build-for-production` skill that it must be started from the project directory, where the client files are.
- Cost: 1 turn, 1 minute.
- Workaround: the path and the working directory from the skill, in `playwright.config.ts`.
- Suggested fix: print the executable's path (and the directory to start it from) at the end of a `--compile` build.
