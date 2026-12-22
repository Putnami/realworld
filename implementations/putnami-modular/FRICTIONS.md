# Frictions: Putnami modular monolith (canary 0.8.0-20261222135559-f2e743d7c)

Run started 2026-12-22 14:04:56 UTC. One entry per friction, written when it happened.

## F1: `putnami upgrade --channel canary` in the new workspace exited with code 2 after a successful run
- When: 14:05 UTC (turn ~6)
- Category: tooling
- What happened: right after `putnami init`, `putnami upgrade --channel canary` printed only success lines (extensions, templates, agent workflows up to date, workspace setup completed) but the shell got exit code 2. Running it again exited 0 with the same output.
- Cost: 1 turn, under a minute.
- Workaround: ran it again and checked the exit code.
- Suggested fix: make the exit code match the output, or print the step that failed.

## F2: `@playwright/test` cannot be resolved by the shared suite from inside a workspace project
- When: 14:20 UTC (turn ~55)
- Category: tooling
- What happened: `specs/e2e/*.spec.ts` import `@playwright/test`, which Node resolves upward from `specs/e2e`, outside the workspace. `putnami deps add @playwright/test@1.63.0 --projects conduit --dev` installs it under `apps/conduit/node_modules`, where the suite does not look. A `playwright.config.ts` inside the project would also enter the project's `test~types` check, which type-checks every TypeScript file of the project and the files they import, and would fail on the suite's own imports.
- Cost: 2 turns, about 3 minutes.
- Workaround: `playwright.config.ts` at the workspace root (no project owns it), run with `NODE_PATH=apps/conduit/node_modules apps/conduit/node_modules/.bin/playwright test -c playwright.config.ts`.
- Suggested fix: a documented recipe in the Playwright section of the testing guide for a suite that lives outside the workspace (or a `putnami e2e` task that runs Playwright with the project's resolution).

## F3: Signed-out "Favorite" links to `/login` broke the suite's strict `a[href="/login"]` locator
- When: 14:25 UTC (turn ~58)
- Category: spec
- What happened: rendering the favorite and follow buttons of a signed-out visitor as links to `/login` made `page.locator('a[href="/login"]')` match 11 elements, and Playwright's strict mode failed `toBeVisible()` in the auth and comment tests. `SELECTORS.md` does not say the navbar's sign-in link must be the only link to `/login`.
- Cost: 1 E2E run, about 5 minutes.
- Workaround: signed-out buttons are `<button>`s in a `GET /login` form.
- Suggested fix (spec): state in `SELECTORS.md` that the page holds exactly one `a[href="/login"]` when signed out, or scope the locator to `.navbar`.

## F4: The default page CSP blocks the theme's CDN stylesheets; the warning was only in the serve log
- When: 14:26 UTC (turn ~60); cause found at 14:41 (turn ~120)
- Category: convention
- What happened: the suite clicks `.tag-list .tag-pill i` and `span.mod-options i.ion-trash-a`, and `locator.click` timed out ("element is not visible"): the empty `<i>` icons had no size because the Ionicons stylesheet never loaded. I first put it down to the sandbox's network. The cause was the default `Content-Security-Policy` of the pages (`style-src 'self' 'unsafe-inline'; img-src 'self' data:`), which refuses the template's cdnjs and Google Fonts stylesheets, and avatars at external URLs. `putnami serve` had said so, once per route, in its log ("the page's Content-Security-Policy refuses https://cdnjs.cloudflare.com to its link ... add https://cdnjs.cloudflare.com to style-src in react({ securityHeaders: { contentSecurityPolicy } })"), but the serve ran in the background and I read its log only for the ready line. The browser blocks silently, and a production server checks nothing.
- Cost: 1 E2E run and a workaround (about 4 minutes), then 3 turns to find the cause while writing the comparison.
- Workaround: first `public/app.css` (a minimum size for the clickable icons, kept); then `react({ securityHeaders: { contentSecurityPolicy } })` with the theme's CDNs in `style-src` and `font-src` and `https:` in `img-src`, as `web/doc/configuration.md` shows.
- Suggested fix: the warning is precise; show it where it is seen, such as on stderr of `putnami build` for the head links it can read statically, or in the dev error overlay of the page. The same default was logged by the three earlier canary runs.

## F5: An enhanced `<Form>` keeps its textarea's text after the action redirects back to the same page
- When: 14:26 UTC (turn ~60)
- Category: doc
- What happened: the comment form posts to the article page's action, which redirects to the same page with `303`. With JavaScript, the client navigation re-renders the page with the new comment, but the uncontrolled `<textarea>` keeps "Test comment", and the suite's "should clear comment form after posting" failed. Without JavaScript the page reloads and the form is empty, so the two paths differ.
- Cost: 1 E2E run, about 2 minutes.
- Workaround: `key={comments.length}` on the form, so React remounts it after each new comment.
- Suggested fix: document it in `forms-and-actions.md` (reset after a successful post), or reset a submitted form when its action redirects to the page it is on.

## F6: A deep import of another domain's internals fails with "Cannot find package", which names the wrong cause
- When: 14:33 UTC (turn ~80)
- Category: error-message
- What happened: to check the boundaries, `libs/profiles/src/index.ts` imported `identity/src/users.table`. The build refuses it, which is what the modular brief wants (the library's `package.json` `exports` only `.`), but the error reads `src/index.ts: Cannot find package 'identity' imported from .../libs/profiles/src/index.ts`, although `identity` is a declared, installed dependency. The same text answers an import of a project that is not declared at all (`articles` from `profiles`), where the fix is different (`putnami deps add`, or a cycle to avoid).
- Cost: 1 turn to tell the two cases apart.
- Workaround: none needed; the boundary holds.
- Suggested fix: say "'identity' does not export './src/users.table'; import from 'identity'" for a subpath outside `exports`, and "'articles' is not a dependency of profiles: `putnami deps add articles --projects profiles`" for an undeclared project.

## E1: A domain test's `createTestApp({ modules })` resolves the dependencies of a dependency from the library under test
- When: 14:34 UTC (evolution, turn ~5)
- Category: missing-feature
- What happened: `libs/bookmarks` depends on `articles` (and `identity`); `articles`' module `.require()`s `ProfileService`, which the `profiles` module provides. The doc says `modules` follows "the modules the project's workspace dependencies export ... followed through each package's own". The bookmarks build bundled the migrations of all four domains, but the test failed in `beforeAll` with `error: Cannot find package 'profiles' from '.../libs/bookmarks'`: the module discovery resolves `profiles` from the bookmarks package, whose isolated `node_modules` only holds its direct dependencies. The failure reads as `Test failed: (unnamed)`, with no stack.
- Cost: 2 turns, about 2 minutes.
- Workaround: `putnami deps add profiles --projects bookmarks --dev`, a dependency no source of bookmarks imports (so the workspace keeps warning about an edge no import backs).
- Suggested fix: resolve each dependency's own dependencies from that dependency's package root, as the build's migration bundling already does.
