# Evolution task: article bookmarks

Every run gets this task once its brief is done (Hurl and E2E green, report
written). It measures what a change costs once the application exists: where
the agent has to edit, what it must re-run, and what breaks.

## The feature

A signed-in user bookmarks articles to read later, privately. Bookmarks are not
favorites: they are not counted, not public, and they do not change the
article object of the RealWorld API (the Hurl suite checks its exact keys).

### API

| Request | Auth | Answer |
|---|---|---|
| `POST /api/articles/{slug}/bookmark` | required | `200` `{"bookmark": {"slug", "createdAt"}}`; bookmarking twice keeps one bookmark and answers its first `createdAt` |
| `DELETE /api/articles/{slug}/bookmark` | required | `204`, also when the article was not bookmarked |
| `GET /api/user/bookmarks?limit=&offset=` | required | `200` `{"articles": [...], "articlesCount": n}`: the same list item shape as `GET /api/articles`, newest bookmark first, default `limit` 20, `offset` 0 |

- Without a token: `401`. Unknown slug on `POST` or `DELETE`: `404`. Errors use
  the RealWorld error body.
- Each user sees only their own bookmarks.
- Deleting an article removes its bookmarks.

### Frontend

- On the article page, a signed-in user sees a button
  `[data-testid="bookmark-button"]` whose text is `Bookmark` or `Unbookmark`;
  a click toggles it, and the state survives a reload.
- A signed-out user sees no bookmark button.
- The navbar of a signed-in user has a `.nav-link` `Bookmarks` to `/bookmarks`.
- `/bookmarks` lists the user's bookmarked articles as `.article-preview`
  items, newest bookmark first, with a `.article-preview` text
  `No bookmarks yet.` when there is none. Signed out, it redirects to `/login`.

## Done means

- `HOST=http://localhost:<port>/api hurl --test --variable host=$HOST --variable uid=$(date +%s) experiments/next-vs-putnami/evolution/bookmarks.hurl` passes.
- `experiments/next-vs-putnami/evolution/bookmarks.spec.ts` passes: add a
  `playwright.evolution.config.ts` beside your `playwright.config.ts` that
  extends it with `testDir` set to this folder; resolve `@playwright/test`
  the same way you did for `specs/e2e`.
- The full Hurl and E2E suites of the brief still pass, and so do the
  framework's own lint, type-check, tests and build.
- Do not edit this folder, `specs/`, `docs/` or `assets/`.

## What to record

Keep logging frictions in `FRICTIONS.md`, with entries titled `E<n>` for this
task. Add an `## Evolution` section to `REPORT.md`:

- UTC times: start of the task, first file edited, Hurl bookmarks green,
  bookmarks E2E green, all suites green again.
- The files you edited or created, by project or folder, with line counts.
- What your tooling re-ran to verify the change: with Putnami, the output of
  `putnami lint,test,build --impacted --dry-run` before you commit, and which
  tasks the cache served on the real run; with Next.js, the commands you ran
  and their duration.
- Any existing test that broke on the way, and why.
