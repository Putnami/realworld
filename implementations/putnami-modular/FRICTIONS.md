# Frictions

Putnami modular monolith, canary `0.8.0-20261223100606-584b16fd7`. One entry per
friction, written when it happened. Times are UTC, on 2026-12-23.

## F1: Raw SQL rows come back camelCase, and the row type parameter does not say so
- When: 11:40 (turn ~75)
- Category: doc
- What happened: `ArticleService.views()` reads tags and favorite counts with
  `conn<{ article_id: string; tag: string }[]>\`SELECT article_id, tag ...\``. The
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
