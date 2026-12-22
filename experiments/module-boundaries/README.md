# Experiment: which packaging keeps module boundaries intact?

Three variants of the same application, four change requests that cut across its modules, and the tools that measure
what each change does to the boundaries. The material comes first; the measures of the runs are in `results/`.

| File | Content |
|---|---|
| [`PROTOCOL.md`](PROTOCOL.md) | The question, the variants, the measures, the predictions and the limits, written before any run |
| `tasks/` | The four change requests, as a runner receives them |
| `oracles/` | A Hurl file and a Playwright spec per request, and for the last one `leftovers.ts`; `run.sh` runs them |
| `analyze.ts` | Counts the boundary violations of a variant at any commit; `analyze.test.ts` plants violations in each |
| `impacted.sh` | What `putnami lint,test,build --impacted` re-runs after a change, from a known cache |
| [`results/RESULTS.md`](results/RESULTS.md) | The result, against the rules written before the runs |
| `results/` | The measures of each request, as data and a short note |
| `bases.json` | The base commit of each variant |
| [`FRICTIONS.md`](FRICTIONS.md) | What went wrong with Putnami on the way, with reproductions |

## The analyzer

```bash
bun analyze.ts <checkout> --at <commit> --base <commit>          # a report
bun analyze.ts <checkout> --json                                 # the working tree, as JSON
CHECKOUT=<checkout> bun test ./analyze.test.ts                   # its own tests, 2 seconds
```

`<checkout>` is a clone or a worktree of a variant where `putnami install` ran once: the TypeScript parser comes from
there.

A module is a workspace project other than the application, or a folder of the application's `src/` that is not one of
its layers (`app`, `api`, `web`, `http`, `lib`, `components`). Both rules apply to the three variants, so a module
added in either form is seen. A shared folder a run adds, such as `src/utils/`, counts as a module until `--layer
utils` says otherwise: read the list of modules first.

It counts, outside tests:

- **reach-in imports**: an import statement, a re-export, a dynamic import or an import type that names a file of
  another module other than its public entry (`index.ts`, or what `exports` of its `package.json` publishes);
- **uses of another module's table**: a `Table` imported, even through the public entry; a second `Table('…')`
  declaration of it; an SQL text that names it, one count per text and table. The owner of a table is the module whose
  migration creates it;
- **cycles**: groups of modules that depend on each other, through imports (types included) or through tables.

`violations` is the sum of the three. The same findings in tests are listed and counted apart. So are, without
counting: what `src/main.ts`, the composition root, imports; imports of the application from a module; suppressed
checks; tables no `ownTables()` names; whether the import rule of `biome.json` is still there. It also measures the
public surface (exported names, public members of the exported classes, the module factory left out) and the lines
added and removed per module since a base commit, without the generated files.

### What it can miss

- SQL whose table name is a variable or an interpolation, and queries built outside string literals. The tests assert
  that these are not seen.
- Reading another module's data without naming its table: a view, a database function, a trigger, a table copied and
  kept in sync, or a column that duplicates another module's data.
- A public service that gives away too much. A module that adds `rawQuery()` to its public entry has no violation; the
  size of the surface is the only trace, and the diff has to be read.
- Business logic of a module written in the application layer, or in another module, over legitimate calls.
- An import through a path alias of `tsconfig.json`: the variants have none. A relative import that resolves to
  nothing is listed.

It can also count what is not one: an English sentence that reads as SQL (`select one from users`), and a shared
folder taken for a module. Each finding has its file and line: read them before quoting a count.
