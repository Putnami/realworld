# conduit

The RealWorld "Conduit" application as one Encore service: the JSON API of
`specs/api/openapi.yml` under `/api`, and the server-rendered frontend, served
by one Bun server that Encore runs and exposes through the `web` gateway.

| File | What it holds |
| --- | --- |
| `index.ts` | The Bun server: routes, static assets, Encore runtime start and shutdown |
| `api.ts` | The JSON API handlers (`/api/...`) |
| `pages.ts` | The HTML pages and their form handlers |
| `domain.ts` | Users, profiles, articles, comments and tags over Postgres, shared by both |
| `auth.ts` | HS256 JWTs; the key is the Encore secret `conduit.JWTSecret` |
| `html.ts` | An escaping HTML template tag and the Markdown renderer |
| `db.ts`, `migrations/` | The `conduit` database and its versioned migrations (2 seeds the demo users) |
| `public/` | Copies of the shared theme and default avatar (`bun run sync-assets`) |

Run it from the app root with `encore run`, then open `http://web.localhost:4000`.
