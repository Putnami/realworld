# Frictions: RealWorld with Putnami TypeScript (canary)

Each entry is written when the friction happens.

## F1: The shared theme cannot be served from outside the workspace
- When: 2026-12-22T14:12Z (turn ~40)
- Category: missing-feature
- What happened: the brief wants `assets/theme/styles.css` (and the default avatar) of the repository served at `/styles.css`. `doc/static-files.md` of `@putnami/application` documents `options.generate.assets` to copy a file from outside the project, but states that a `from` outside the workspace fails the build. The workspace is `implementations/putnami/`, a subfolder of the repository, so the theme is outside it.
- Cost: no turn lost (the doc says so up front), but the files are now vendored copies that can drift from the source.
- Workaround: copied `styles.css` and `default-avatar.svg` into `conduit/public/` and added `staticFiles()`.
- Suggested fix: allow `from` to name a file of the enclosing Git repository (or an explicit allowlist in `putnami.workspace.json`), so a workspace nested in a larger repository can serve a shared asset without a copy.

## F2: `putnami serve` does not say which database it connected to
- When: 2026-12-22T14:13Z (turn ~45)
- Category: error-message
- What happened: I had started a local PostgreSQL on port 5432 for the run. `putnami serve conduit --port 3000` logged `serve database: none started: the composed run hands the service its configuration`, then `migration applied` four times, but my server shows no new database. The app works, so a database is provisioned somewhere, but the log never names its URL, nor how to open a `psql` on it.
- Cost: one extra command (listing my server's databases) to understand where the data went; ~1 minute.
- Workaround: none needed; I used the API and the pages to inspect data.
- Suggested fix: print the database URL (password masked) of the composed run, with a hint such as `putnami db shell conduit`, next to `listening`.

## F3: The strict tsconfig refuses `claims.sub` on the verified JWT claims
- When: 2026-12-22T14:12Z (turn ~42)
- Category: convention
- What happened: `verifyHmacJwt(token, { secret })?.sub` failed `putnami build` with `Property 'sub' comes from an index signature, so it must be accessed with ['sub']` (`noPropertyAccessFromIndexSignature`). The project's `AGENTS.md` warns about the flag for `process.env`, and the authentication guide's own example (`verifyHmacJwt(...)?.sub`) uses the dot form that this tsconfig refuses.
- Cost: one build cycle, under a minute.
- Workaround: `?.['sub']`.
- Suggested fix: type the standard claims (`sub`, `exp`, `iat`, `iss`, `aud`) as named members of the claims type, or write the guide's example in the form the template's tsconfig accepts.
