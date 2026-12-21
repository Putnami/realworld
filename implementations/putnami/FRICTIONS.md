# Frictions: RealWorld in Putnami TypeScript (canary)

CLI `0.8.0-20261221082107-f34c32b57`; `@putnami/web`, `@putnami/application`,
`@putnami/database`, `@putnami/runtime` and the `@putnami/typescript` extension at
`0.8.0-20261221123246-15900aa5a`; template `typescript-web-database@0.8.0-20261220111912-08adec212`.

## F1: Migrations order by namespace first, so domains that reference each other need ordered namespace names
- When: 12:50 UTC (turn ~22)
- Category: convention
- What happened: one domain folder per table group (`users`, `articles`, `comments`) with one `sqlSourceInline` namespace each, as the template's layout suggests. The `putnami-add-table` skill says migrations apply in byte order of `<namespace>/<name>`, so `articles/...` runs before `users/...` and its `REFERENCES users(id)` would fail, whatever the timestamps in the migration names say. The guide `build-a-web-app.md` and `database/AI.md` only say "in byte order of the name", which reads as the timestamp.
- Cost: ~1 turn, no failed run (the skill said it).
- Workaround: namespaces `conduit-1-users`, `conduit-2-articles`, `conduit-3-comments`.
- Suggested fix: order migrations across namespaces by migration name (the timestamp), or let a source declare `after: ['users']`; at least say "namespace first" in `database/AI.md` and `migrations.md` where the order is described.
