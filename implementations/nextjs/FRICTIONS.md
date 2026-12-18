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

## F3: ESLint flags a Google Fonts `<link>` in the App Router root layout with a Pages Router message
- When: 16:47 UTC (turn ~50)
- Category: error-message
- What happened: `npm run lint` on `app/layout.tsx` warned `Custom fonts not added in pages/_document.js will only load for a single page` (`@next/next/no-page-custom-font`). The project has no `pages/` directory; a `<link>` in the root layout applies to every page, so the warning is wrong for the App Router.
- Cost: 1 turn, ~2 min
- Workaround: added `&display=swap` and a line-level `eslint-disable` with a comment. `next/font/google` was not used because the RealWorld templates load fonts from a `<link>` and it downloads fonts at build time.
- Suggested fix: skip `no-page-custom-font` for files under `app/`, or reword it for the root layout.

## F4: The shared E2E suite cannot resolve `@playwright/test` from outside the implementation
- When: 16:48 UTC (turn ~53)
- Category: tooling
- What happened: with `testDir: "../../specs/e2e"`, `npx playwright test --list` failed with `Error: Cannot find module '@playwright/test'` required from `specs/e2e/playwright.base.ts`: Node resolves the import from the spec folder, which has no `node_modules`.
- Cost: 1 turn, ~2 min
- Workaround: run Playwright with `NODE_PATH=$PWD/node_modules` (baked into the `test:e2e` npm script).
- Suggested fix: document the `NODE_PATH` (or symlink) step next to `playwright.base.ts` for implementations that keep the suite out of tree.

## F5: A generic `try/catch` in route handlers swallows the Cache Components prerender bail-out
- When: 16:49 UTC (turn ~58)
- Category: doc
- What happened: `next build` printed `Error: Route /api/articles/feed needs to bail out of prerendering at this point because it used request.headers` (digest `NEXT_PRERENDER_INTERRUPTED`) from my shared `handle()` wrapper, which catches every error to map domain errors to JSON. With Cache Components on, `GET` route handlers are prerendered at build time; reading `request.headers` throws an internal error that my `catch` turned into a logged 500. The Route Handlers guide explains the prerendering model but does not warn that a `try/catch` around request access interferes with it; `unstable_rethrow` is documented only from the page/`notFound()` angle.
- Cost: 2 turns, ~4 min
- Workaround: `await connection()` at the top of `handle()` (all API responses are per-request) and `unstable_rethrow(err)` first in the `catch`.
- Suggested fix: mention `unstable_rethrow` (and `connection()`) in the Route Handlers "With Cache Components" section, and give the build error a hint when the interruption was caught by user code.

## F6: `redirect()` and `notFound()` return HTTP 307/404 in dev but 200 in production
- When: 16:50 UTC (turn ~62)
- Category: convention
- What happened: `next dev` answered `/settings` (signed out) with `307 Location: /login` and `/article/nope` with `404`. After `next build && next start`, both answered `200`: the prerendered shell (empty here, the root layout reads the session) is flushed first, so `redirect()` becomes a client-side redirect embedded in the RSC payload (`NEXT_REDIRECT;replace;/login;307`) and `notFound()` renders the 404 UI with `noindex`. This holds even with `export const instant = false`. It is documented, but only in a "Good to know" deep in the Streaming guide ("The HTTP contract"); the `redirect()` reference still describes 307/308 status codes.
- Cost: 3 turns, ~6 min (noticing, reading, adding Proxy)
- Workaround: auth redirects moved to `proxy.ts` (JWT cookie check before rendering), keeping the in-page `redirect()` as a fallback. Unknown articles/profiles still answer 200 with the not-found UI.
- Suggested fix: state the dev/prod difference in the `redirect()` and `notFound()` references, and have `next dev` behave like production so it shows up before deployment.

## F7: Cache Components keeps previous pages mounted after navigation, breaking the shared E2E selectors
- When: 16:55 UTC (turn ~72)
- Category: convention
- What happened: first full E2E run: 85 passed, 6 failed. Four failures were strict-mode or count mismatches caused by pages that were no longer on screen: `locator('a[href="/login"]') resolved to 2 elements` (the second, `Have an account?`, from the hidden `/register` page), `h1:has-text(title)` matched in both `/tag/x` and the hidden `/`, and `.article-preview` counted 3 on `/profile/u/favorites` (1 visible + 2 from the hidden `/profile/u`). With `cacheComponents: true` (the `create-next-app` default) the App Router wraps routes in React `<Activity>` and only hides the previous route (`display: none`). The Preserving UI state guide documents it and tells test authors to use visibility-aware locators, but there is no switch to turn it off short of disabling Cache Components, and an implementation cannot change a shared suite.
- Cost: 4 turns, ~8 min
- Workaround: set `cacheComponents: false` in `next.config.ts` (and removed the `instant` exports, which only apply with it). The app reads the session on every page, so Cache Components brought no prerendering benefit here. One failure was mine (a second `a[href="/login"]` in the comment prompt).
- Suggested fix: offer a config to unmount previous routes (or cap preserved routes at 0) while keeping Cache Components, and mention the test impact in the `create-next-app` defaults.

## F8: `npm i -D vitest` fails with ERESOLVE on the `@types/node@^20` that `create-next-app` scaffolds
- When: 16:54 UTC (turn ~75)
- Category: tooling
- What happened: `npm i -D vitest vite-tsconfig-paths` failed (`ERESOLVE could not resolve ... While resolving: vitest@5.1.2 Found: @types/node@20.19.43`); my first attempt only showed the last lines, so the failure surfaced later as `vitest: not found` and as type errors in `next build`. The Vitest guide's install line does include `@types/node@24`, but `create-next-app` itself scaffolds `@types/node@^20`.
- Cost: 2 turns, ~3 min
- Workaround: installed with `@types/node@24` as the guide shows.
- Suggested fix: scaffold the `@types/node` major the testing guides expect.

## F9: Client-side navigation commits the URL late, so a logout server action gets cancelled by the next `page.goto`
- When: 16:59 UTC (turn ~85)
- Category: convention
- What happened: `auth.spec.ts › should fail login with wrong password` failed 6/6 (`page.fill('input[name="email"]')` timed out on `/login` because the user was still signed in and Proxy redirected to `/`). The suite's `logout()` helper clicks `a[href="/settings"]`, then `Promise.all([waitForURL('/'), click('Or click here to logout')])`. With `<Link>`, the App Router changes the URL only when the new route's payload arrives, so `waitForURL('/')` resolved at once (still on `/`); the test then called `page.goto('/login')`, which aborted the in-flight logout server action, and the browser never applied its `Set-Cookie` deletion. A SPA clears its token synchronously on click; an httpOnly-cookie session needs the response.
- Cost: 3 turns, ~7 min
- Workaround: the navbar Settings link is a plain `<a>` (full navigation): Playwright's `click` waits for document navigations, so `/settings` is committed before `waitForURL('/')` starts.
- Suggested fix: none required from Next.js; worth a line in the Server Actions docs that a navigation started while an action is pending drops its response (including cookies), so session changes should not rely on fire-and-forget clicks.
