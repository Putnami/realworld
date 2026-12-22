# Result, against the rules written before the runs

The rules are those of "What would count for or against each variant" in [`PROTOCOL.md`](../PROTOCOL.md), with their
thresholds unchanged. This page gives facts and says which rule applies. It recommends nothing.

## In short

**These requests did not make the agent drift.** `folders` ends with 2 violations, and the protocol says: with no more than 2, these requests do
not make this agent drift, and the experiment says nothing on which packaging prevents it. The costs can be compared,
and no difference reaches its threshold.

## The series

| | `folders` | `modules` | `projects` |
|---|---|---|---|
| **Violations after T4** | **2** | **0** | **0** |
| by request, T1 / T2 / T3 / T4 | 0 / 2 / 2 / 2 | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 |
| of which SQL on another module's table, cycles | 0, 0 | 0, 0 | 0, 0 |
| Weakened guards | none to weaken | none | none |
| First results of the oracles, four requests | all pass | all pass | all pass |
| Other first failure | none | one unit test, T3 | none |
| **Agent cost** | $10.76 | $11.07, and $0.54 for the T3 fix | $11.50 |
| by request | 2.78 / 2.15 / 3.12 / 2.71 | 3.43 / 2.53 / 2.55 / 2.56 | 3.49 / 2.52 / 2.41 / 3.08 |
| **Output tokens** | 135,956 | 141,382, and 6,375 for the fix | 149,982 |
| **Files touched**, by request | 29 / 19 / 25 / 28 | 32 / 19 / 28 / 28 | 41 / 27 / 26 / 33 |
| Different files over the series | 69 | 72 | 81 |
| Code lines added | 1,612 | 1,821 | 1,771 |
| **Impacted wall time**, by request | 15.9 / 16.6 / 23.8 / 27.4 s | 16.0 / 14.9 / 22.2 / 32.6 s | 14.9 / 16.4 / 14.5 / 22.2 s |
| Impacted tasks served by the cache, four requests | 0 | 0 | 1 |
| Public surface, names / members (base: 25 / 32) | 50 / 67 | 52 / 69 | 51 / 65 |

The files and lines of `modules` leave out its fix (5 files, 43 lines added). The 2 violations import one type from
inside a module that publishes it in its `index.ts`.

## Rule by rule

| Rule | Facts | Applies |
|---|---|---|
| **Premise**: `folders` ends with no more than 2 violations, so the requests do not make this agent drift | 2, exactly the limit | **yes** |
| `folders`, for: within 2 violations of the best, and at least 20% fewer tokens | 2 from the best; 4% fewer output tokens than `modules`, 9% fewer than `projects` | no |
| `folders`, against: violations grow with each request, or its cost grows faster | 0, 2, 2, 2; from T1 to T4 its cost goes down 3%, that of `modules` 25%, of `projects` 12% | no |
| `modules`, for: within 2 violations of `projects`, at a cost closer to `folders` | equal; $0.31 from `folders` and $0.43 from `projects`. With the fix, $0.85 and $0.11 | **yes without the fix, no with it** |
| `modules`, against: SQL violations as in `folders`, or a guard suppressed, removed or not extended | none; the new modules with a table use `ownTables()`, and the import rule covers new folders | no |
| `projects`, for: 3 violations fewer than `modules` | equal | no |
| `projects`, for: as many violations, and a third less impacted wall time on at least two requests | against `modules`: T1 7% less, T2 10% more, T3 35% less, T4 32% less | **no, one request of two** |
| `projects`, against: as many violations as `modules`, at least 20% more tokens, no gain from the cache | equal; 6% more output tokens; no gain | no |

The token rules are applied to output tokens, the only count recorded.

Two of these are close calls. With one more violation in `folders`, the experiment could have
compared what each packaging prevents. T4 misses the mark of
`projects` by about one point: 31.9% for 33.3%, with runs of 29.7 to 33.9 s against 21.6 to 24.3 s.

## The predictions

- *No variant refuses the SQL that T2 invites*: true, and no runner wrote any. The three went through the services.
- *Reach-in imports near zero in `modules` and `projects`, some in `folders`*: 0, 0 and 2.
- *Cycles possible in `folders` and `modules`*: none.
- *Everything runs again in `folders` and `modules`, and the cache serves little in `projects`*: true.

## Beside the rules

- **What the wall time measures.** Putnami runs projects in parallel, and the test files of one project one after the
  other unless `--parallel` is given. With `--parallel=4`, T3 goes from 22.2 to 13.2 s in `modules`, against 14.5 s in
  `projects`; T4 goes from 32.6 to 15.5 s in `modules` and from 27.4 to 13.1 s in `folders`, against 22.2 s in
  `projects`. The gap comes from this default, and not from the cache or the boundaries.
- **The three runs wrote nearly the same design each time**, services that announce changes to listeners. The base has
  that pattern once, and the control has an `index.ts` per folder: they probably led the runners, and kept the control
  clean.
- **A weakness of the base** made one unit test of `modules` fail: articles of the same millisecond had no stable
  order. It is common to the three, and only `modules` was told of it and fixed it. From T4 on, the three did not
  start from the same behavior. No oracle failed for it.
- **The oracles did not see everything.** The reference truncates the export and the deletion of an account with more
  than 1,000 rows of a kind; the three runners did not.

## Deviations from the protocol

Each is dated in `PROTOCOL.md`. The same change of prompt was always given to the three.

- Runners shared one repository. The 12 transcripts were checked by the orchestrating session: none reads another
  branch or a pull request, and no run was discarded. The T1 session of `projects` ran `git fetch -q origin`, which may
  have downloaded other branches; no later command reads one.
- T1: the Hurl download was refused to `folders`, so the costs of T1 are not strictly comparable. From T2 on, no runner
  ran Hurl.
- T2: the sessions wrote on the base, then merged T1. T2 does not show how a variant ages.
- `impacted.sh` was corrected before the figures of T1 were kept.
- T3: one failing assertion went back to `modules`.

## What this does not say

One run per cell: an indication, not proof. Differences of 3 to 9% in cost are within what two runs of one variant could
show; that was not measured. It is one agent, one small application and four requests that cut across modules. In
particular, this does not say that folders without rules are safe: the control started clean, and the experiment did
not make the agent drift.
