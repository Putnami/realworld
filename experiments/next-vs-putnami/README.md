# Experiment: RealWorld in Putnami TypeScript vs Next.js

Goal: measure what a coding agent pays to build the same application with each
framework, and record every friction it meets, so that the frictions become
framework issues and, later, the input of a Next.js to Putnami migration path.

This directory is an experiment workspace on a fork of the spec hub. It is not
part of the RealWorld spec, and nothing under `specs/` changes for it.

## Protocol

- Three runs, each in its own fresh session and container, with the same
  model, the same environment and the same brief: [`BRIEF.md`](BRIEF.md). Only
  the framework section of the session prompt differs, and the modular run
  adds [`BRIEF-MODULAR.md`](BRIEF-MODULAR.md).
- Each run builds its implementation from an empty folder:
  - Putnami, one application: `implementations/putnami/`, branch `work/adoring-thompson-4y8k45-putnami`
  - Putnami, modular monolith: `implementations/putnami-modular/`, branch `work/adoring-thompson-4y8k45-putnami-modular`
  - Next.js: `implementations/nextjs/`, branch `work/adoring-thompson-4y8k45-next`
- Once its brief is done, each run gets the same evolution task,
  [`evolution/EVOLUTION.md`](evolution/EVOLUTION.md) (article bookmarks), with
  its own oracle: `evolution/bookmarks.hurl` and `evolution/bookmarks.spec.ts`.
  It measures what a change costs in an application that exists.
- The oracle decides success, not the agent: the Hurl API suite
  (`specs/api/hurl/`) and the Playwright E2E suite (`specs/e2e/`), unmodified.
- Each run keeps two files beside its code:
  - `FRICTIONS.md`: every friction, as it happens (see the brief for the format);
  - `REPORT.md`: test results, timeline checkpoints, size of the code, and
    what the agent had to read to learn the framework.

## Measures

| Measure | Source |
|---|---|
| Success | Hurl pass/fail count, E2E pass/fail/skip count |
| Agent cost | Tokens, turns and wall time of the session (read by the orchestrating session) |
| Learning cost | Documents read and commands run before the first source file (from `REPORT.md`) |
| Timeline | First page served, Hurl green, E2E green (from `REPORT.md`) |
| Change cost | Evolution task: time, tokens, files touched, what the tooling re-ran (from `REPORT.md`) |
| Frictions | `FRICTIONS.md`, by category and cost |
| Code size | Hand-written lines of code, generated code excluded |

Results are consolidated in `RESULTS.md` once the runs end.
