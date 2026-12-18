# RealWorld (Conduit) — Next.js

One Next.js application (App Router) serving both the RealWorld REST API under `/api`
(route handlers) and the server-rendered Conduit frontend, backed by PostgreSQL through
Prisma with versioned migrations.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript
- PostgreSQL + Prisma 7 (`prisma/migrations`, driver adapter `@prisma/adapter-pg`)
- JWT (`jose`) for the API (`Authorization: Token <jwt>`); the frontend keeps the same JWT in an httpOnly cookie
- `marked` + `sanitize-html` for article bodies

## Layout

```
app/api/**/route.ts   REST API (route handlers)
app/**/page.tsx       pages (Server Components)
app/actions.ts        Server Actions used by the forms
components/           UI components (Server, plus a few Client Components for forms)
lib/services/         domain logic shared by the API and the pages
lib/                  database client, auth, session, validation, formatting
proxy.ts              auth redirects before rendering
prisma/               schema, migrations, seed (johndoe, janedoe)
tests/                unit tests (Vitest)
```

## Running

```sh
npm install
cp .env.example .env              # DATABASE_URL, JWT_SECRET
npm run db:migrate && npm run db:seed
npm run build && npm run start    # http://localhost:3000
```

`npm run dev` starts the dev server. `styles.css` and `default-avatar.svg` are copied from
the spec hub (`../../assets`) into `public/` before `dev` and `build`.

## Checks

```sh
npm run lint
npm run typecheck
npm test                     # Vitest unit tests
npm run test:api             # Hurl suite against http://localhost:3000
npm run test:e2e             # Playwright suite (TEST_MODE=ssr) against the production server
```

Seeded users log in with the password `password123`. Over plain HTTP outside `localhost`,
set `INSECURE_COOKIES=1` so the production session cookie is not marked `Secure`.
