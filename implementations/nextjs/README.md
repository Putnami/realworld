# RealWorld (Conduit) with Next.js

One Next.js 16 application (App Router) serving both the RealWorld REST API under `/api`
and the server-rendered Conduit frontend, backed by PostgreSQL through Prisma.

## Layout

| Path | What |
|---|---|
| `app/api/**/route.ts` | REST API route handlers (`specs/api/openapi.yml`) |
| `lib/` | Domain layer shared by the API and the pages: validation, users, articles, comments, JWT, session |
| `app/**/page.tsx`, `components/` | Server-rendered pages; forms post to Server Actions (`app/actions.ts`) |
| `proxy.ts` | Redirects signed-out visitors of `/editor`, `/settings` and `/?feed=following` to `/login` |
| `prisma/` | Schema, versioned migrations, seed (`johndoe`, `janedoe` and demo articles) |
| `tests/` | Unit tests (Vitest) |
| `playwright.config.ts` | Runs the shared E2E suite of `../../specs/e2e` |

The API authenticates with `Authorization: Token <jwt>`; the frontend keeps the same JWT in
an httpOnly cookie. `/styles.css` and `/default-avatar.svg` are copied from `../../assets`
by `scripts/sync-assets.mjs` before `dev` and `build`.

## Run

```sh
cp .env.example .env          # DATABASE_URL, JWT_SECRET
npm install                   # also generates the Prisma client
npm run db:migrate            # prisma migrate deploy
npm run db:seed               # demo users and articles
npm run build && npm start    # http://localhost:3000
```

## Check

```sh
npm run lint && npm run typecheck && npm test
HOST=http://localhost:3000 ../../specs/api/run-api-tests-hurl.sh
TEST_MODE=ssr API_BASE=http://localhost:3000/api npm run test:e2e
```

See `FRICTIONS.md` and `REPORT.md` for the experiment notes.
