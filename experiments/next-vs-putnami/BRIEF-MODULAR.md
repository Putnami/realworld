# Brief addendum: Putnami modular monolith

This run follows [`BRIEF.md`](BRIEF.md) in full, with one more constraint: the
application is a modular monolith that uses the Putnami workspace as a
monorepo. Everything else (what to build, done means, environment, what to
record, delivery) is unchanged.

## Architecture

- One Putnami workspace in `implementations/putnami-modular/`.
- One project per business domain, each a library of the workspace, for
  example:
  - `identity`: users, registration, login, password hashing, JWT;
  - `profiles`: profiles and follows;
  - `articles`: articles, tags, favorites, feed;
  - `comments`: comments.
  Choose the cut yourself if another one fits better, and log why.
- Each domain project owns its tables, its migrations and its services, and
  exposes them as a Putnami module: its public services are provided with
  `visibility: 'public'`, its internals stay private to the module.
- The API endpoints and the page loaders and actions use the same services,
  injected by the framework's dependency injection. No page calls the API over
  HTTP, and no business rule is written twice.
- One application project composes the modules, serves `/api` and the
  frontend, and builds into one production executable.
- A domain depends on another only through the other's public services, never
  its tables or repositories. Declare the dependencies between projects in the
  workspace, so that `putnami projects deps` shows the graph and
  `--impacted` follows it. Enforce the boundaries with what the workspace
  offers, and log as a friction what it does not.
- Each domain project has its own tests, against its own isolated database.

## More to record

In `REPORT.md`, add:

- The project graph (`putnami projects deps` or equivalent) and why you cut it
  that way.
- What the modular structure cost you compared with one project, as you saw
  it, and what it gave you.
