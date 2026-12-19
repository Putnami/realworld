# Frictions

Run: Putnami TypeScript on the canary channel (CLI and packages `0.7.2-20261219120029-c50acfb7f`).
Turn numbers are approximate (one turn = one tool round).

## F1: `options.generate.assets` cannot copy a file from outside the workspace
- When: 18:31 UTC (turn ~36)
- Category: missing-feature
- What happened: the brief asks to serve the repository's shared theme `assets/theme/styles.css` at `/styles.css`. The workspace is `implementations/putnami/`, two levels below the repository root, so `{"from": "/../../assets/theme/styles.css", "to": "public/styles.css"}` fails the build: `options.generate.assets source "/../../assets/theme/styles.css" resolves outside the workspace (/home/user/realworld/assets/theme/styles.css); move the file into the workspace`. The error message is clear and says what to do.
- Cost: 1 turn, 1 minute.
- Workaround: copied `styles.css` and `default-avatar.svg` into `conduit/public/` (vendored, excluded from the line count).
- Suggested fix: allow a source under the Git repository root that contains the workspace (a workspace nested in a monorepo of another tool is common), or document the limit next to the option.

## F2: Migrations of several domains apply in namespace order, which the docs do not say
- When: 18:32 UTC (turn ~38)
- Category: doc
- What happened: following the template's layout (one domain folder per table, each with its own `sqlSourceInline({ namespace })`), the first `putnami serve` failed: `Migration "articles/20260101000100-create-articles" failed: relation "users" does not exist`, although the users migration has an earlier timestamp and its plugin is registered first. Migrations sort by their full key `<namespace>/<name>`, so `articles/...` runs before `users/...`. `doc/migrations.md` only says names sort "within the feature's namespace". Putting every source under one shared namespace is refused (`migration provider "sql:conduit" is declared more than once ... give each provider a unique namespace`).
- Cost: 3 turns, 4 minutes.
- Workaround: namespaces that sort in dependency order: `conduit-1-users`, `conduit-2-articles`, `conduit-3-comments`, `conduit-9-demo-seed`.
- Suggested fix: order migrations across namespaces by their timestamp name (the name already carries the intended order), or let a source declare `after: ['users']`; and document the cross-namespace order in `migrations.md` and in the `putnami-add-table` skill, which tells to copy a domain folder for the next table (the next table usually references the first).
