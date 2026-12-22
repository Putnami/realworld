# Blocking a user

Some people are not welcome under an author's articles. Let a user block
another one.

## API

| Request | Auth | Answer |
|---|---|---|
| `POST /api/profiles/{username}/block` | required | `200` `{"block": {"username", "createdAt"}}`; blocking twice keeps one block and answers its first `createdAt` |
| `DELETE /api/profiles/{username}/block` | required | `204`, also when the user was not blocked |
| `GET /api/user/blocks` | required | `200` `{"blocks": [{"username", "createdAt"}], "blocksCount": n}`, newest first |

- Unknown username: `404`. Blocking oneself: `422`
  `{"errors": {"username": ["can't be yourself"]}}`. Without a token: `401`.

When Alice blocks Bob:

- Bob cannot follow Alice: `403` `{"errors": {"profile": ["forbidden"]}}`. He
  cannot comment on her articles or favorite them: `403`
  `{"errors": {"article": ["forbidden"]}}`. He still reads them, and can still
  unfavorite them, unfollow her and delete his own comments.
- If either followed the other, that ends, as if they had unfollowed, and
  unblocking does not restore it.
- What Bob writes disappears for Alice: his articles from every list of
  articles she sees (the global one with any filter, her feed, the search, her
  bookmarks), his comments from every article, and his notifications from hers.
  The counts that come with these lists (`articlesCount`, `notificationsCount`,
  `unreadCount`) leave them out too, and pages stay full.
- Alice still opens Bob's profile, and an article of his whose address she has.
- Nothing changes for anyone else, nor for Bob beyond the refusals above. The
  objects of the existing API do not change, and neither do the favorites and
  comments he already left.
- Unblocking brings his articles, comments and notifications back.

## Frontend

- On the profile page of someone else, a signed-in user sees a button
  `[data-testid="block-button"]` whose text is `Block` or `Unblock`; a click
  toggles it, and the state survives a reload. Signed out, or on one's own
  profile, there is none.
- When Bob clicks Follow on Alice's profile, the page stays, with
  `profile forbidden` in `.error-messages`. When he posts a comment on one of
  her articles, the page stays, with `article forbidden` in `.error-messages`.
