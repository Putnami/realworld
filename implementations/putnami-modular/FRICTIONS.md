# Frictions

Putnami modular monolith, canary `0.8.0-20261223100606-584b16fd7`. One entry per
friction, written when it happened. Times are UTC, on 2026-12-23.

## F1: Raw SQL rows come back camelCase, and the row type parameter does not say so
- When: 11:40 (turn ~75)
- Category: doc
- What happened: `ArticleService.views()` reads tags and favorite counts with
  ``conn<{ article_id: string; tag: string }[]>`SELECT article_id, tag ...` ``. The
  rows came back as `{ articleId, tag }`, so `t.article_id` was `undefined`, every
  article answered `tagList: []` and `favorited: false`, and two Hurl files failed
  (`articles.hurl`, `favorites.hurl`). The type parameter accepted the snake_case
  shape without complaint. I first suspected the request transaction (a read on
  another connection not seeing the write) and changed `conn('read')` to `conn()`,
  which changed nothing.
- Cost: 3 turns, about 2 minutes.
- Workaround: alias every column to its camelCase name (`article_id AS "articleId"`),
  as `doc/advanced-queries.md` recommends; the behavior is stated in `AI.md` too
  ("Rows from `this.sql` and `this.conn()` come back camelCase"), which I had not read
  that far.
- Suggested fix: type the row of a raw query so a snake_case key is an error, for
  example by mapping the type parameter's keys through the same camelCase step, or
  name the camelCase step in the JSDoc of `conn()` and `sql`, where the editor shows it.

## F2: `redirect()` throws, so a redirect built ahead of time cancels the action
- When: 11:50 (turn ~95)
- Category: convention
- What happened: the article page's action prepared its answer before branching,
  ``const here = redirect(`/article/${slug}`, 303);``, then switched on the form's
  intent (favorite, follow, comment, delete). `redirect()` of
  `@putnami/application` throws, so every POST to the article page redirected back
  without doing anything; 13 E2E tests failed (comments, favorites, delete). No
  error, no log line: the page simply showed the old data. Elsewhere,
  `return redirect(...)` reads as if it returned a value, which hid the difference.
- Cost: 4 turns, about 5 minutes (a Playwright script and a debug log to see that
  the form reached the action with the right fields).
- Workaround: `const here = () => redirect(...)`.
- Suggested fix: name the throwing helper for what it does, or make `redirect()`
  return the response and keep a separate `throw redirect()` idiom; at least type
  it `never` and have the lint rule flag code after a call to it.

## F3: The lint's a11y rules refuse the clickable tag icon the E2E contract requires
- When: 11:55 (turn ~105)
- Category: tooling
- What happened: the selector contract removes a tag by clicking `.tag-list .tag-pill i`.
  An `onClick` on the `<i>` failed `putnami lint` (biome: event handler on a static
  element, click without key handler); adding `role='button'` and a key handler
  failed two other rules (`useSemanticElements`,
  `noNoninteractiveElementToInteractiveRole`), and one `biome-ignore` comment naming
  both rules did not suppress the second.
- Cost: 4 turns, about 3 minutes.
- Workaround: a `<button type='button'>` around the `<i>`: the click on the icon
  bubbles to the button, and the lint is clean.
- Suggested fix: none needed in the framework; the lint was right. The message could
  suggest wrapping the element in a `<button>`.

## F4: A second `a[href="/login"]` on the article page broke the suite's strict locator
- When: 11:52 (turn ~100)
- Category: spec
- What happened: under a signed-out article, I wrote "Sign in or sign up to add
  comments" with links to `/login` and `/register`, as the RealWorld apps do.
  `comments.spec.ts` "should require login to post comment" asserts
  `expect(page2.locator('a[href="/login"]')).toBeVisible()`, a strict locator: with
  the navbar's link it matched two elements and failed. The selector contract does
  not say that the navbar's sign-in link must be the only one on a page.
- Cost: 1 full E2E run, about 3 minutes.
- Workaround: the hint under the article links to `/register` only.
- Suggested fix (spec): scope the locator to the navbar (`nav.navbar a[href="/login"]`),
  as `auth.spec.ts` already does, or say in `SELECTORS.md` that the link is unique.

## E1: `putnami test --e2e` runs `playwright.config.ts` only; a second suite needs a switch in it
- When: 12:01 (evolution, turn ~10)
- Category: missing-feature
- What happened: the evolution task asks for a `playwright.evolution.config.ts`
  beside `playwright.config.ts`. `putnami test --e2e` runs the project's
  `node_modules/.bin/playwright test` from the project directory with no `--config`,
  and neither `putnami test --help` nor the extension's `doc/03-test.md` (found under
  `~/.putnami/artifacts`) names a way to pick another config. AGENTS.md says never to
  start Playwright by hand.
- Cost: 2 turns, about 2 minutes.
- Workaround: the brief's settings moved to `playwright.brief.config.ts`;
  `playwright.evolution.config.ts` extends them with the evolution `testDir`;
  `playwright.config.ts` exports one or the other on `CONDUIT_E2E=evolution`, and
  `CONDUIT_E2E=evolution putnami test --projects conduit --e2e` runs the bookmarks
  suite (the environment reaches the Playwright process).
- Suggested fix: `putnami test --e2e --e2e-config <file>` (or an `e2e.configs` list in
  the project's options, each run as its own step).
