# Brief: build RealWorld (Conduit) as one full-stack application

You build the RealWorld "Conduit" application, API and frontend, as one
application served by one server, with the framework named in your session's
prompt. A second session builds the same application with another framework
from this same brief; the two are compared. Work autonomously to the end: do
not stop to ask questions, make the reasonable choice and log it.

## What to build

- The REST API of `specs/api/openapi.yml`, served under `/api` by your
  application (for example `http://localhost:<port>/api/users/login`).
- The server-rendered frontend of
  `docs/src/content/docs/specifications/frontend/` (templates, routing, styles),
  with the shared theme `assets/theme/styles.css` served at `/styles.css`, and
  the selector contract of `specs/e2e/SELECTORS.md`.
- Persistence in PostgreSQL, with versioned migrations.
- Authentication: JWT bearer tokens for the API, as the spec says; the frontend
  may keep its session in an httpOnly cookie.
- A seed that creates the demo user `johndoe` with a few articles, which the
  E2E suite expects in `ssr` mode.

## Done means

1. The Hurl suite passes in full, unmodified:
   `HOST=http://localhost:<port> specs/api/run-api-tests-hurl.sh` (the Hurl files
   add `/api` themselves)
2. The Playwright E2E suite passes, unmodified, in `ssr` mode against your
   application: `TEST_MODE=ssr API_BASE=http://localhost:<port>/api`, with a
   `playwright.config.ts` in your implementation that extends
   `specs/e2e/playwright.base.ts` (`testDir` pointing at `specs/e2e`). Tests the
   suite itself skips in that mode are fine; record how many.
3. The framework's own lint, type-check and tests pass.
4. A production build runs.

Never edit anything under `specs/`, `docs/` or `assets/`: the implementation
conforms to them. If you believe the spec itself is wrong, log it as a friction
of category `spec` and move on.

## Environment

- Hurl is not installed: download the 8.0.0 release binary
  (`hurl-8.0.0-x86_64-unknown-linux-gnu.tar.gz` from the Orange-OpenSource/hurl
  GitHub releases) into `~/.local/bin`. Older versions cannot parse the
  suite's `count()` JSONPath.
- PostgreSQL 16 binaries are in `/usr/lib/postgresql/16/bin`; there is no
  Docker. Run a local server yourself when you need one (initdb as the
  `postgres` user, in a directory that user can write).
- Chromium and Playwright are pre-installed (see your system prompt).

## What to record, as you go

Keep these two files in your implementation folder, in English.

`FRICTIONS.md`, one entry per friction, written when it happens, not at the
end. A friction is anything that cost you a turn you would not have needed with
perfect knowledge: a doc you could not find or that was wrong, an unclear error,
a missing feature you worked around, a tool that misbehaved, a convention you
guessed wrong.

```
## F<n>: <one-line title>
- When: <UTC time> (turn ~<n>)
- Category: doc | error-message | missing-feature | tooling | convention | environment | spec
- What happened: <facts, the command or file, the error text>
- Cost: <turns and minutes lost, roughly>
- Workaround: <what you did>
- Suggested fix: <what the framework or its docs should change>
```

`REPORT.md`, written at the end:

- Results: Hurl (files passed / total, requests), E2E (passed / failed /
  skipped), lint, tests, build.
- Timeline, UTC times of: start, first source file written, first page served,
  first Hurl file green, Hurl fully green, E2E fully green, end.
- Learning: the documents, guides and commands you read or ran before writing
  your first source file, with a rough size of each.
- Code: hand-written lines of code by area (API, frontend, database, tests,
  config), generated and vendored code excluded; the command you used to count.
- The architecture you chose and why, in a few lines.
- What you could not finish, if anything, and why.

## Delivery

- Commit on your branch as you reach milestones (API green, E2E green, report),
  and push. Do not commit `node_modules`, build outputs, databases or test
  reports.
- When done, open a draft pull request from your branch into
  `work/adoring-thompson-4y8k45`, titled `realworld: <framework> implementation`.
- No commit, pull request or file names an agent, a model or a session link.
