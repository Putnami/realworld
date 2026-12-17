# Frictions: RealWorld with Next.js

Package manager: **npm** (the one bundled with Node 22, `create-next-app --use-npm`).
Chosen because it needs no extra setup, runs dependency install scripts without an
approval step (pnpm 10 blocks them, which matters for Prisma), and is the default in
the Next.js docs. The rest of this repository uses bun, but the implementation is a
standalone Next.js app.

ORM / migrations: **Prisma** (`prisma migrate`), judged the most common choice with
Next.js today (Vercel templates, Next.js learn course, most tutorials).

## F1: Cache Components and Partial Prefetching are on by default in a fresh app
- When: 2026-12-17 22:06 UTC (turn ~10)
- Category: convention
- What happened: `create-next-app@16.5.3` wrote `cacheComponents: true` and `partialPrefetching: true` into `next.config.ts` without any prompt (the `--cache-components` flag in `--help` suggests it is opt-in). With Cache Components, reading `cookies()` outside a `<Suspense>` boundary is a build error, and `GET` route handlers are prerendered at build time unless they touch request data. For an app where every page depends on the session cookie, this changes how every page and handler must be written.
- Cost: ~3 turns, ~6 minutes reading `caching.md`, `cacheComponents.md`, `partialPrefetching.md`, `authentication-with-cache-components.md`, `instant-navigation.md` before writing code.
- Workaround: Kept the defaults (the brief says "as create-next-app sets it up"); planned to put session reads behind `<Suspense>` and to call `connection()` in route handlers that read no request data.
- Suggested fix: `create-next-app --help` should say the flag is now a default (and offer `--no-cache-components`); the authentication guide should start with a minimal "cookie session + Suspense" layout example rather than iron-session + `use cache: private`.

## F2: npm `latest` tag of `prisma` points at a release candidate
- When: 2026-12-17 22:07 UTC (turn ~12)
- Category: tooling
- What happened: `npm view prisma version` returns `8.0.0-rc.45` (published the same day); `dist-tags.latest` is an RC, so `npm i prisma` would install a pre-release major.
- Cost: 1 turn, ~1 minute.
- Workaround: Pinned the last stable line, `prisma@7.10.1`, `@prisma/client@7.10.1`, `@prisma/adapter-pg@7.10.1`.
- Suggested fix: (Prisma) keep `latest` on the stable line and publish RCs under `next` only.

## F3: `prisma init` writes `prisma7.config.ts` and ignores `--url`
- When: 2026-12-17 22:07 UTC (turn ~13)
- Category: tooling
- What happened: `npx prisma init --datasource-provider postgresql --url postgresql://postgres@localhost:5432/conduit` created `prisma7.config.ts` (not the documented `prisma.config.ts`) and still wrote the placeholder `DATABASE_URL="postgresql://johndoe:randompassword@localhost:5432/mydb"` into `.env`. The generated config also needs `dotenv`, which is not a dependency of the project (it was only present transitively).
- Cost: 1 turn, ~2 minutes.
- Workaround: Renamed the file to `prisma.config.ts`, fixed `.env` by hand, added `dotenv` as an explicit dev dependency.
- Suggested fix: (Prisma) honour `--url`, generate `prisma.config.ts`, and add `dotenv` to the install hint or avoid it.

## F4: `HOST` in the brief and CLAUDE.md includes `/api`, but the Hurl files append it
- When: 2026-12-17 22:10 UTC (turn ~25)
- Category: spec
- What happened: The brief and the repository CLAUDE.md say `HOST=http://localhost:<port>/api ./run-api-tests-hurl.sh`, but every request in `specs/api/hurl/*.hurl` is `{{host}}/api/...`, so that value targets `/api/api/...` and every file fails with 404/500.
- Cost: 1 turn, ~1 minute.
- Workaround: Ran with `HOST=http://localhost:3000`.
- Suggested fix: Fix the command in CLAUDE.md (and in the brief) to `HOST=http://localhost:3000`, or make the Hurl files use `{{host}}/users`.
- Resolution: an error of the brief, since corrected on the base branch (Hurl 8.0.0, `HOST` without `/api`); the unmodified suite passes with Hurl 8.0.0.

## F5: The Hurl suite cannot pass on Hurl 7.1.0: `$[?count($.*) == 1]` is rejected
- When: 2026-12-17 22:11 UTC (turn ~27)
- Category: spec
- What happened: Commit 4248dbe ("checking no additional keys") added `jsonpath "$[?count($.*) == 1]" exists` to almost every request. Hurl 7.1.0, the version the brief prescribes, fails each file at the first such line with `error: Invalid JSONPath ... JSONPath expression '$[?count($.*) == 1]' is not valid` (RFC 9535 function extensions are not supported). Result with the prescribed binary: 13/13 files fail, whatever the backend does. Releases 8.0.0 and 8.1.0 exist on GitHub; running the suite with another binary than the brief prescribes was not allowed in this run.
- Cost: 3 turns, ~4 minutes.
- Workaround: Kept Hurl 7.1.0 for the official run and reported it as is. To still verify the backend, ran a copy of the suite in a scratch directory (outside `specs/`) with only that line filtered out: 13/13 files and 157/157 requests pass. The filtered assertion (exactly one top-level key) holds by construction: every handler returns `{user}`, `{profile}`, `{article}`, `{articles, articlesCount}`, `{comment}`, `{comments}`, `{tags}` or `{errors}`.
- Suggested fix: Pin the Hurl version the suite needs in `specs/api/README.md` and in CI (a version that supports RFC 9535 `count()`), or express the check as `jsonpath "$.*" count == 1`, which Hurl 7.1.0 accepts.
- Resolution: an error of the brief, since corrected on the base branch (Hurl 8.0.0, `HOST` without `/api`); the unmodified suite passes with Hurl 8.0.0.

## F6: The documented "session behind `<Suspense>`" pattern leaves the fallback header in the DOM after `load`
- When: 2026-12-17 22:20 UTC (turn ~55)
- Category: doc
- What happened: Following `authentication-with-cache-components.md` ("A component that reads the session must sit behind a `<Suspense>` boundary"), the root layout rendered `<Suspense fallback={<NavBar user={undefined} />}><Header /></Suspense>`. The resolved header streams into a `<div hidden>` and React swaps it in later than the `load` event (observed ~1–3 s, and never within 10 s during a Playwright run). Meanwhile the page has two `a.navbar-brand` elements, so the E2E health check fails on a strict-mode violation. Nothing in the error or the docs hints that a fallback can outlive the `load` event.
- Cost: 4 turns, ~8 minutes (DOM inspection script, reading `messages/blocking-prerender-dynamic.md`).
- Workaround: `export const instant = false` on the root layout and on every page ("Allow blocking route"), and read the session directly in the layout with no `<Suspense>`: each request renders fully on the server, like a classic SSR app.
- Suggested fix: The authentication guides should present `instant = false` as the first-class option for apps whose every page depends on the session, and say that streamed fallbacks are revealed after `load`, which matters for tests and for no-JS clients.

## F7: `create-next-app` pins `@types/node@^20`, which blocks installing Vitest
- When: 2026-12-17 22:19 UTC (turn ~62)
- Category: tooling
- What happened: `npm i -D vitest vite-tsconfig-paths` failed with `ERESOLVE could not resolve ... While resolving: vitest@5.1.2 Found: @types/node@20.19.43`: the scaffold pins `@types/node` to `^20` while Vitest 5 wants a newer one. The Vitest guide's install line does include `@types/node@24`, which is easy to miss.
- Cost: 1 turn, ~1 minute.
- Workaround: Installed `@types/node@24` together with Vitest, as the guide's first command does.
- Suggested fix: Scaffold with the `@types/node` major that matches the supported Node LTS, or call out the peer conflict in the Vitest guide.

## F8: Cache Components keeps left pages in the DOM (hidden `<Activity>`), breaking selector-based tests; no way to turn it off on its own
- When: 2026-12-17 22:26 UTC (turn ~70)
- Category: missing-feature
- What happened: First full E2E run: 6 failures, all strict-mode violations or wrong counts caused by elements of pages the browser had left: `a[href="/login"]` matched the visible navbar link and the hidden register page's "Have an account?"; `.tag-list .tag-default:has-text("test")` matched the article's tag and the hidden editor's tag pill; `.article-preview` counted 3 on the Favorited tab (1 visible + 2 from the hidden My Articles page). With `cacheComponents`, Next.js wraps visited routes in React `<Activity mode="hidden">` instead of unmounting them. `guides/preserving-ui-state.md` documents this and recommends changing the tests (`getByRole`, `.filter({ visible: true })`), which is not possible when the test suite is a shared contract. There is no config option to disable route preservation or to cap it at zero.
- Cost: 6 turns, ~12 minutes (diagnosis, reading `preserving-ui-state.md` and `use-router.md`, a DOM probe script, a failed workaround).
- Workaround: First tried `app/template.tsx` dropping its children in an Effect cleanup when Activity hides the page; it works, but the hidden page is emptied up to ~0.5 s after the navigation, and Playwright fails on a strict-mode violation without retrying, so tests stayed flaky. Final: set `cacheComponents: false` (and removed `partialPrefetching`, which requires it), departing from the scaffold defaults. This also made the `instant = false` exports of F6 unnecessary.
- Suggested fix: Offer a config switch for route preservation independent of Cache Components (or a per-segment `preserve = false`), and mention in `cacheComponents.md` that adopting it changes what DOM queries see.

## F9: `next build` type-checks `playwright.config.ts`, and the shared suite outside the app cannot resolve `@playwright/test`
- When: 2026-12-17 22:21 UTC (turn ~58)
- Category: tooling
- What happened: `next build` failed with `../../specs/e2e/playwright.base.ts(1,52): error TS2307: Cannot find module '@playwright/test'`. The config imports the shared base from `../../specs/e2e`, which has no `node_modules` of its own; the same resolution problem hits the Playwright runner when it loads the spec files.
- Cost: 1 turn, ~2 minutes (the runner side was anticipated).
- Workaround: Mapped `@playwright/test` to `./node_modules/@playwright/test` in `tsconfig.json` `paths` (type-check) and set `NODE_PATH=$PWD/node_modules` in the `test:e2e` script (runtime).
- Suggested fix: (Spec hub) document how an implementation that vendors `specs/e2e` outside its package resolves `@playwright/test`; (Next.js) say in the TypeScript docs that `next build` type-checks every file the `tsconfig.json` includes, test configs too.

## E1: Two oracles in one Playwright config folder need a second config file and the same `NODE_PATH` trick
- When: 2026-12-17 22:31 UTC (evolution, turn ~3)
- Category: tooling
- What happened: The evolution suite lives in `experiments/next-vs-putnami/evolution`, outside the app, like `specs/e2e`; it imports helpers from `specs/e2e` and `@playwright/test`, which do not resolve from there (same cause as F9). No new error was met because the F9 workaround was reused, but the config had to be duplicated (`playwright.evolution.config.ts` spreading `playwright.config.ts`) and another script added.
- Cost: < 1 turn, ~1 minute.
- Workaround: `playwright.evolution.config.ts` extends the main config with another `testDir`; `test:e2e:evolution` sets `NODE_PATH=$PWD/node_modules`.
- Suggested fix: None needed from Next.js; the spec hub could ship a `package.json` with `@playwright/test` next to its suites.

No other friction in the evolution task: the change followed the existing layering (Prisma model, domain function, route handler, Server Action, component) and every suite was green on its first run.
