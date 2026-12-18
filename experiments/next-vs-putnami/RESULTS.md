# Results: RealWorld in Putnami TypeScript vs Next.js

Three runs on 2026-12-17, one per variant, each in its own fresh session and
container with the same model and environment. Pull requests:
[Putnami, one application](https://github.com/Putnami/realworld/pull/2),
[Next.js](https://github.com/Putnami/realworld/pull/3),
[Putnami, modular monolith](https://github.com/Putnami/realworld/pull/4).

**One run per variant: every number below is an anecdote, not a measure.** The
DX benchmark of the Putnami repository asks for 5 runs a side before a success
rate compares, and for non-overlapping ranges before a timing or token count
does. Read the tables as what each run did; read the frictions as the robust
output.

Agent cost comes from each session's own run records (turns, output tokens,
cache reads, list cost, wall time), not from the reports the agents wrote:
self-reported costs disagreed with the commit times in at least one run.

## Brief: build the application

| | Putnami, one app | Next.js | Putnami, modular |
|---|---|---|---|
| Hurl (unmodified, 8.x) | 157 / 157 | 157 / 157 | 157 / 157 |
| E2E, `ssr` | 92 passed, 0 failed, 48 skipped | 92 passed, 0 failed, 48 skipped | 92 passed, 0 failed, 48 skipped |
| Lint, tests, production build | pass | pass | pass |
| Deviation from the defaults | none | Cache Components turned off (F8) | none |
| Wall time | 22.9 min | 25.2 min | ~24 min (22:23 to 22:47, from the report) |
| First page served | +2 min | +11 min | not compared |
| Agent turns | 145 | 113 | 255 (brief and evolution in one turn) |
| Output tokens (thinking included) | 90,948 (20,135) | 97,585 (31,587) | 177,695 (45,133), with evolution |
| Cache reads | 36.2 M | 27.1 M | 88.4 M, with evolution |
| List cost | $11.67 | $9.57 | $24.97, with evolution |
| Hand-written lines | ~2,330 | ~2,030 | ~3,390 (402 of tests) |
| Frictions (framework or tooling) | 7 | 7 | 15 |
| Frictions caused by the brief | 2 | 2 | 2 (and 1 more in the evolution) |

## Evolution: article bookmarks

| | Putnami, one app | Next.js | Putnami, modular |
|---|---|---|---|
| Bookmarks Hurl and E2E | green on the first run | green on the first run | green on the first run |
| Existing suites | still green | still green | still green |
| Wall time | 5.5 min | 5.4 min (includes a Hurl 8 re-run) | ~10 min (22:55 to 23:05, from the report) |
| Agent turns | 24 | 23 | in the 255 above |
| Output tokens | 13,370 | 14,696 | in the total above |
| List cost | $2.33 | $2.19 | in the total above |
| Hand-written lines | ~190 | ~190 | ~450 added, 12 removed, in 3 projects (one new) |
| What the tooling re-ran | `--impacted` found no baseline on the work branch; dry run `UNKNOWN` for 11 of 14 tasks | everything (no affected-test selection); E2E 139 s | see below |

The modular run cut the change as a new `bookmarks` domain that reaches
articles only through one new public method of the articles service. Its
`--impacted --baseline HEAD` selected `conduit` and `bookmarks` but missed
`articles`, whose tracked files changed, and `comments`, which depends on it
(F17). Adding a project rewrote the root `package.json`, `bun.lock` and
`putnami.workspace.json`, which are inputs of every project, so the real run
re-ran 65 tasks and served 7 from the cache, untouched domains included; the
next run, after a one-file change, re-ran 18 and served 50.

## Reading

1. **On a small, well-known app, Putnami and Next.js tie on outcome and time.**
   Both reach every oracle in about 23 minutes, and the change costs the same.
   The Putnami run got its first page out 9 minutes earlier: the workspace
   guidance (`AGENTS.md`, the installed skills, `context pack`) let the agent
   learn the framework while building it, although the model knows Next.js far
   better.
2. **The Putnami single-app run cost more: 145 turns against 113, $11.67
   against $9.57, about +22%.** It did more small steps (more tool calls, more
   cache reads, less thinking). With one run a side this is not a measure, but
   it is the first number to check with repeated runs.
3. **The frictions differ in kind.** Putnami's are documentation gaps and small
   CLI gaps (a nested `.git` from `init`, custom JWT authentication documented
   only in `.d.ts` files, `<Style href>` that loads nothing, no
   `deps add --dev`), cheap to fix. Next.js's costliest are structural defaults
   (Cache Components keeping left pages in the DOM, the documented
   session-in-`<Suspense>` pattern), about 26 minutes of the run, ended by
   turning a default off.
4. **The modular monolith works, but costs about twice as much to build, and
   does not yet pay back on a change.** Its extra frictions are almost all in
   module composition and dependency injection (a module does not see a
   sibling's public provider and the error names the wrong fix; a scoped
   provider resolves in the root container; `.inject()` on an endpoint replaces
   a preset's; a library module gets no test database), and in boundaries (the
   workspace does not stop a domain from importing another's internals). The
   payback the variant exists to show, a change that re-runs only what it
   reaches, is blocked by `--impacted` (no baseline on a work branch, tracked
   changes missed when the workspace is a repository subfolder) and by root
   files that every project depends on.
5. **RealWorld is too small to separate the frameworks.** Most of each run is
   reading the spec and running the suites. A comparison that can conclude
   needs repeated runs and changes that cross domains, a schema change with its
   migration, or a change to an authorization rule.

## Next steps

- File the Putnami frictions of the three runs as issues, `--impacted`
  (F17 and E1 of the runs) and the module composition errors first.
- Add RealWorld to the DX benchmark as a reproducible task with a Next.js mode,
  5 runs a side, so the cost difference of point 2 is measured.
- Write harder evolution tasks for the next round, the same for every variant.
