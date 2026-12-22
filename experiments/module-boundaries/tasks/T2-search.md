# Search and popular articles

Readers can only browse by tag or author. Let them search the articles, and
see the most popular ones first when they want to.

## API

`GET /api/search/articles?q=&sort=&limit=&offset=`, authentication optional,
answers `200` `{"articles": [...], "articlesCount": n}`: the same list item
shape as `GET /api/articles`.

- `q` is split on spaces into words. An article matches when each word appears
  in its title, its body or the username of its author; two words may appear in
  two different places. Case does not matter, a word matches inside a longer
  one, and `%` and `_` are ordinary characters. Without `q`, or with a blank
  one, every article matches.
- `sort` is `recent`, the default: newest article first; or `popular`: the
  number of favorites plus the number of comments, highest first, and the
  newest first among equals. Any other value answers `422`
  `{"errors": {"sort": ["is invalid"]}}`.
- `limit` is 20 by default and `offset` 0; `articlesCount` counts every match.

## Frontend

- The navbar has a `.nav-link` `Search` to `/search`, signed in or not.
- `/search` has a form with an input `[data-testid="search-input"]` and a
  button `[data-testid="search-submit"]`. Submitting it opens
  `/search?q=<text>`; the input shows the text again.
- Two links, `[data-testid="sort-recent"]` and `[data-testid="sort-popular"]`,
  keep the text and change the order through `sort=` in the address; the
  current one has the class `active`.
- The results are `.article-preview` items, 10 to a page, with the `.pagination`
  of the other lists, which keeps the text and the order. Without a text, the
  page lists every article.
- With no result, the page shows `[data-testid="search-empty"]` with the text
  `No articles found.`
