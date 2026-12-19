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
