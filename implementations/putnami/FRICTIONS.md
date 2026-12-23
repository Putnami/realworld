# Frictions: RealWorld with Putnami TypeScript (canary)

Each entry was written when it happened. Times are UTC, on 2026-12-23. The run
started at 10:54:59.

## F1: The shared theme lives outside the workspace, so `options.generate.assets` cannot copy it
- When: 10:58 (turn ~22)
- Category: convention
- What happened: `@putnami/application` `doc/static-files.md` documents
  `options.generate.assets` with the very example `{ "from": "/assets/theme/styles.css", "to": "public/styles.css" }`,
  but a leading `/` means the workspace root (`implementations/putnami/`), and a
  `from` outside the workspace fails the build. The RealWorld theme is in the
  repository root, two levels above the workspace.
- Cost: one read, no failed command (under a minute).
- Workaround: copied `assets/theme/styles.css` and `assets/media/default-avatar.svg`
  into `conduit/public/` (vendored, excluded from the line counts).
- Suggested fix: allow a `from` inside the enclosing Git repository (or an explicit
  opt-in such as `"allowOutsideWorkspace": true`), since a workspace nested in a
  larger repository is a common layout.

## F2: `public/` is not served until `staticFiles()` is added
- When: 11:04 (turn ~45)
- Category: convention
- What happened: `/styles.css` answered 404 on the first serve. The project's
  `AGENTS.md` does say that `public/` is served only once `src/main.ts` adds
  `.use(staticFiles())`; I had read it and forgot it, because the template ships
  no `public/` folder and its `main.ts` does not mount the plugin.
- Cost: 1 turn, 1 minute.
- Workaround: `.use(staticFiles())` in `src/main.ts`.
- Suggested fix: mount `staticFiles()` in the `typescript-web*` templates (it serves
  nothing when there is no `public/`), or have `putnami serve` warn when a
  `public/` folder exists and no plugin serves it.
