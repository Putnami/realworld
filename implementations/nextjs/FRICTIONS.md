# Frictions — Next.js run

Package manager: **npm** (the `create-next-app` default; the most widely documented path
for Next.js, and it avoids running Next.js on a non-Node runtime).
Database library: **Prisma** (`prisma migrate` for versioned SQL migrations), judged the
most common ORM paired with Next.js today.

## F1: `prisma` npm `latest` tag points to a release candidate, mismatched with `@prisma/client`
- When: 16:39 UTC (turn ~22)
- Category: tooling
- What happened: `npm install -D prisma` installed `8.0.0-rc.45` (dist-tag `latest` = `next` = RC), while `npm install @prisma/client` installed `7.10.1`. The CLI and client majors did not match; the CLI also printed a box asking to upgrade `@prisma/client@latest`.
- Cost: 1 turn, ~2 min
- Workaround: pinned `prisma@7.10.1` and `@prisma/adapter-pg@7.10.1` to match the client.
- Suggested fix: keep the `latest` dist-tag on the stable line for both packages, or publish them in lockstep.

## F2: `prisma init` ignores `--url` and writes `prisma7.config.ts`
- When: 16:41 UTC (turn ~24)
- Category: tooling
- What happened: `npx prisma init --datasource-provider postgresql --url postgresql://postgres@localhost:5432/conduit` wrote a placeholder `DATABASE_URL="postgresql://johndoe:randompassword@..."` in `.env` (the `--url` value was dropped) and named the config file `prisma7.config.ts` instead of the documented `prisma.config.ts`. It also says "add `import 'dotenv/config'`" and the generated config imports `dotenv`, which is not a dependency it installs.
- Cost: 1 turn, ~2 min
- Workaround: renamed the file to `prisma.config.ts`, wrote `.env` by hand; `dotenv` happened to be present transitively.
- Suggested fix: honour `--url`, use the documented file name, and add `dotenv` to devDependencies when the generated config imports it.
