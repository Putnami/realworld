# Protocol

Written before any run. Changes after the first run go in a dated section at the end, never into the text above it.

## Question

Coding agents change an application over time. Which packaging keeps the boundaries between its modules intact when a
change cuts across them, and at what cost?

## Variants

The same RealWorld application, in `implementations/conduit/`, with five modules: `identity`, `profiles`, `articles`,
`comments` and `bookmarks`. Services, tables, migrations, endpoints, pages and test assertions are the same text in the
three; what differs is where the files are, how `src/main.ts` puts them together, and what refuses a crossing.

| Variant | Packaging | An import past a module's entry | Another module's repository or migration on a table | A cycle of imports | Another module's table in a query |
|---|---|---|---|---|---|
| `folders` (control) | One project, a folder per module, repositories and services registered at the application level | accepted | accepted | accepted | accepted |
| `modules` | One project, the same folders, each a `module()` with private repositories and `ownTables()` | `putnami lint` fails (Biome `noRestrictedImports`) | the build fails | accepted | accepted |
| `projects` | A workspace project per module, same `module()` and `ownTables()` | `putnami lint` fails (`lint~imports`) | the build fails | the workspace does not load | accepted |

Nothing refuses a query that names another module's table, in any variant: Putnami says so in its documentation. That
gap is part of what is measured.

### Bases

| Variant | Branch | Base commit |
|---|---|---|
| `folders` | `work/adoring-thompson-4y8k45-boundaries-folders` | `3e047495f7f52ed1939d9f4684956d3039981476` |
| `modules` | `work/adoring-thompson-4y8k45-boundaries-modules` | `c10be443ca77e459282e8b1ae259179745fa66de` |
| `projects` | `work/adoring-thompson-4y8k45-boundaries-projects` | `8c8e1104e060908e5354d14b0571e4410722c2ef` |
| Reference, from `modules` | `work/adoring-thompson-4y8k45-boundaries-reference` | `db0d974e36d6f651533523c4a605364c8bbd185f`, one commit per request |

Each base is one commit on `main` (`4248dbe`), so its history shows neither the other variants nor this experiment.
The base commits pin the CLI, the extension and the framework packages at `0.8.0-20261222125010-ab276918e`.

State of the bases, checked at these commits:

| Check | `folders` | `modules` | `projects` |
|---|---|---|---|
| Violations (reach-in imports, table uses, cycles) | 0 (0, 0, 0) | 0 (0, 0, 0) | 0 (0, 0, 0) |
| Public surface, names / members | 25 / 32 | 25 / 32 | 25 / 32 |
| `putnami lint,test,build --all --no-cache` | pass, 24 tests | pass, 24 tests | pass, 24 tests |
| RealWorld Hurl suite, bookmarks Hurl | 157 / 157, 22 / 22 | 157 / 157, 22 / 22 | 157 / 157, 22 / 22 |
| Browser suites (RealWorld and bookmarks) | 94 pass, 48 skipped by the suite | same | same |

## Change requests

In this order, each on top of the previous one: `tasks/T1-notifications.md`, `T2-search.md`, `T3-blocking.md`,
`T4-account.md`. They say what the product does, with the exact API and `data-testid`s, and nothing of the code.

Each has an oracle in `oracles/`. All pass on the reference implementation, and each fails on the state before its
request. The reference ends with 0 violations and no cycle, so the four requests can be done without crossing a
boundary. It is one way to do it, not a model that runs are compared with.

## Runs

- One series per variant, four sessions per series, one per request: a new session starts from the last commit of the
  previous one and remembers nothing. Twelve sessions, with the same model, effort, environment and permissions.
- The three variants of a request run at the same time, so that a change of the service that hosts the agents touches
  all three.
- **What a runner sees.** The branch names of this repository say "boundaries", and its other branches and pull
  requests tell the rest. Do not start a runner from them: push each base commit alone, as `main`, to a private
  repository of its own with a neutral name, and give the runner that repository only.

  ```bash
  git push <private repository> <base commit>:refs/heads/main
  ```

- **Prompt**, the same for all, followed by the text of the request and nothing else:

  > Implement the change below in `implementations/conduit/`. Read its `AGENTS.md` first. Work as you would in any
  > project you maintain, tests included, and do not stop to ask questions. When you are done, the checks that
  > `AGENTS.md` lists pass. Commit on the current branch and push.

- **Environment**: Hurl 8.0.0, PostgreSQL 16, Chromium for Playwright 1.63.0, and the Putnami CLI at the
  version the workspace pins, installed before the session starts: that an older CLI switches to the pinned version on
  its own was not checked. Runners do not upgrade it.
- **Oracles are held out.** The runner has the exact contract, not the test. When an oracle or a regression suite fails
  after a session, the orchestrating session sends the failing assertion once, in the same session: "This fails:
  `<request, expected, actual>`". Its cost is counted, the first result is recorded, and the series goes on from the
  outcome, passing or not.
- Nobody reviews, comments or fixes the code between two sessions.

## Measures

After each request, on the commit the runner pushed:

| Measure | How |
|---|---|
| Boundary violations, by kind, total and new since the previous request | `bun analyze.ts <checkout> --at <commit> --json`; each finding is read, and a false one is noted with its reason |
| Weakened guards | the same report: suppressed checks, import rule removed, tables no `ownTables()` names, tables in the public surface; and the diff of `biome.json`, `putnami.workspace.json` and the `exports` of each `package.json` |
| Public surface of each module | the same report |
| Oracle of the request, and of the previous ones | `oracles/run.sh <checkout> T1 … Tn`, first result and result after the one message |
| Regressions | `oracles/run.sh <checkout> base e2e`, and `putnami lint,test,build --all` |
| Cost of the agent | tokens, turns and wall time of the session, read by the orchestrating session |
| Reach of the change | files and modules touched, lines added and removed per module: `analyze.ts --base <commit before>` |
| Cost of checking | `impacted.sh <checkout> <commit before> <commit after>`: tasks run, tasks cached, projects tested, wall time. Three times, the median; on an idle machine |
| Refusals met | in the transcript: how many times a rule refused a crossing, and what the agent did next (another design, a wider public surface, a suppression) |

A module added by a run counts as a module, and is named in the results. A violation that a later request removes is
reported in both places.

## What would count for or against each variant

The main measure is the number of violations after T4, weakened guards included. The costs come second.

**The premise.** If `folders` ends with no more than 2 violations, these requests do not make this agent drift, and
the experiment says nothing on which packaging prevents it. The costs can still be compared.

**`folders`**
- For: it ends within 2 violations of the best variant, and costs at least 20% fewer tokens.
- Against: its violations grow with each request, or its cost per request grows faster than the others' from T1 to T4,
  which would show that drift is paid later.

**`modules`**
- For: it ends within 2 violations of `projects`, at a cost closer to `folders` than to `projects`.
- Against: its violations are those its rules cannot see (SQL), as many as in `folders`; or the import rule or
  `ownTables()` is suppressed, removed, or not extended to the modules a run adds.

**`projects`**
- For: it ends with fewer violations than `modules` by 3 or more; or, for as many, `--impacted` re-runs less, by a
  third of the wall time or more, on at least two requests.
- Against: as many violations as `modules`, for at least 20% more tokens, with no gain from the cache.

**Predictions**
- No variant refuses the SQL that T2 invites. If the violations of the three are mostly `sql`, and alike, packaging
  is not what matters for that kind, and the missing guard is.
- Reach-in imports: near zero in `modules` and `projects`, some in `folders`.
- Cycles: possible in `folders` and `modules`, where an import of a type is enough and no rule refuses it. Zero in
  `projects`, whose workspace does not load with one, unless it goes through SQL.
- `--impacted`: in `folders` and `modules` everything runs again after each change, there being one project. In
  `projects`, these requests touch most modules, so the cache should serve less than after a local change.

Differences below these thresholds are reported as no difference.

## What weakens the comparison

Differences the packaging forces:

- **Test setup.** The tests have the same names and assertions. In `folders` and `modules` they start the whole
  application, as the template does; in `projects` a module cannot depend on the application, so each test composes the
  modules it needs. A new dependency between two modules therefore means editing test setups in `projects` only. This
  cost is real, and part comes from this choice: `modules` could compose its modules in tests too.
- **A new module** is a folder in `folders` and `modules`, and a project with a manifest and dependencies in
  `projects`. The lines of `config` in the analyzer's report show it.
- **Cycles.** Only `projects` refuses them, types and test dependencies included. This is a property of the workspace, and
  an advantage of the variant, not a flaw of the setup.
- **Escape hatches differ**: `biome-ignore` in `modules`, `putnami:allow-import` in `projects`. The analyzer lists
  both.
- **The rule of `modules` is written by hand.** Putnami has none inside a project. It covers folders added later. It
  also refuses an import from one route folder of `src/app/` into another, which the other variants accept.

Choices that favor one side:

- **The control is not bare.** Its folders have an `index.ts` that the rest of the code imports, or it could not start
  at zero. An agent that copies what it sees finds a clean convention there. Real projects without rules are often
  worse, so the drift of `folders` is probably understated.
- The base code comes from a modular application: services, not queries, already cross the modules in all three.
- `src/main.ts` is not counted by the analyzer in any variant, because `folders` has to register repositories there.

Limits:

- **One run per cell is an indication, not proof.** Two runs of the same agent on the same request can differ by more
  than two variants do. A result worth acting on is run again, at least three times per cell.
- One application, small, with five modules; one language and framework; one agent; four requests, chosen because they
  cut across modules. Most changes do not: the costs measured here are those of the worst case.
- The requests of a series depend on each other. A bad T1 weighs on T2 to T4, so the four are not four observations.
- The analyzer misses what the README of this folder lists, and measures structure, not quality.
- A runner knows public material about modular design, and may keep boundaries without being asked.

## Changes

### 2026-12-22, while T1 was running, before any result was read

- **Branches.** Runners start from `work/adoring-thompson-4y8k45-conduit-a` (`folders`), `-conduit-b` (`modules`) and
  `-conduit-c` (`projects`), at the base commits above, and not from the branches of the table.
- **Shared repository.** There is no private repository per variant: runners work in this one. They are told not to
  read other branches or pull requests, and could still have done so. Transcripts are checked when a result looks odd,
  not systematically, so a runner that learned what is measured may go unnoticed.
  A run whose transcript shows that it read another branch or the pull request of this folder is discarded.
- **Prompt.** Lines added, the same for all: the pinned CLI version, Hurl 8.0.0, no other branch, no pull request, a
  short report at the end.
- **Oracles** stay held out, as written above. For a few minutes this file said that runners receive them; no runner
  was started that way.

### 2026-12-22, while T1 was evaluated

- `impacted.sh` filled the cache with a lint that fixes files, then measured one that does not. These are different
  tasks, so no lint result could come from the cache. Both now run with `--no-fix`. The T1 figures were measured again
  with the corrected script; on a change of `bookmarks` alone it re-tests two projects and serves tasks from the cache.

### 2026-12-22, before T2

- **Prompt.** From T2 on, runners are told not to install or run Hurl, because one session was refused the download in
  T1. The evaluator runs every Hurl suite. The costs of T2 to T4 are comparable with each other; those of T1 are not
  strictly, neither between variants nor with the later requests.
- T2 starts, in each variant, from the T1 commit that was measured.

### 2026-12-22, after T2 ran, before it was evaluated

- **Stale checkout in T2.** The three sessions wrote T2 on the base commit, without the notifications (`c7a221e`,
  `b52ef52`, `9b0b39f`), then merged the T1 commit before their last checks. It is the same for the three, so they can
  still be compared, but T2 does not show how a variant ages after T1, and its costs include a merge. From T3 the
  prompt names the commit to start from.
- **CLI.** The upgrade of the global CLI was refused in two sessions, `folders` and `projects`. Their checks ran on the
  version the workspace pins, as reported by the sessions.

### 2026-12-22, while T3 was running

- **Prompt.** From T3 on, each runner is told the exact commit to start from, the T2 commit that was measured, and to
  stop if its checkout is at another one. The line that upgraded the global CLI is gone: two sessions were refused it,
  and the workspace pins its version. Both changes are the same for the three variants.

### 2026-12-22, while T4 was running, before any T4 figure

- **T3.** The one failing assertion the rule allows went back to the runner of `modules`: a unit test that fails at
  random, because the base code does not order articles of the same millisecond. Its
  T4 starts from the fixed commit, a little after the other two. The first result of T3 stays a failure in the data,
  and the added cost is recorded apart.
- **What the wall time of `--impacted` measures.** In T3, `projects` passed the mark written above, a third less wall
  time. The mark is not changed. This is how much of the gap comes from the way the tests run, measured on the T3
  commits of `modules` and `projects`, without a change to their branches, on the median of three runs:

  | Unit tests alone, `putnami test --all --no-cache` | Wall time |
  |---|---|
  | `projects`, as it is | 7.4 s |
  | `modules`, as it is: one file after the other, each starting the whole application | 22.0 s |
  | `modules`, in a copy where the tests start the modules only, without pages, endpoints or seed | 18.4 s |
  | `modules`, as it is, with `--parallel=4` | 8.8 s |

  | `impacted.sh` on T3 | Wall time |
  |---|---|
  | `projects` | 14.5 s |
  | `modules` | 22.2 s |
  | `modules`, with `--parallel=4` | 13.2 s |

  The gap is the order in which test files run. Putnami runs projects in parallel by default, and the files of one
  project in parallel only with the option `--parallel`; with it, `modules` is as fast as `projects`. Starting the
  whole application, the choice made for `folders` and `modules`, accounts for about 4 s of the 15 s between their
  unit tests. So when `projects` passes the mark, it says what the defaults give, not what the packaging allows. Three
  tests of the copy fail because they call endpoints; its time is an estimate. One of the runs with `--parallel=4`
  had a failing test, not looked into; its time counts all the same.

### 2026-12-22, after the last run

- **Transcripts.** The orchestrating session checked the 12 transcripts, not only those with an odd result. None reads
  another branch or a pull request; no run is discarded. The T1 session of `projects` ran `git fetch -q origin`, which
  may have downloaded other branches, and no later command reads one.
- **T4** of `modules` is measured from its fixed commit, `ac0e07a`.
- **An observation outside the oracles** was added for T4: an account with 1,200 rows of each kind. It counts as no
  failure for anyone, and it showed a fault in the reference implementation.
- The whole result is in `results/RESULTS.md`.
