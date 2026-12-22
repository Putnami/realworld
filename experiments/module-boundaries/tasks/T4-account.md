# Export my data, delete my account

People must be able to leave, and to take their data with them.

## API

| Request | Auth | Answer |
|---|---|---|
| `GET /api/user/export` | required | `200` `{"export": {...}}`: everything the user has in the application |
| `DELETE /api/user` with `{"user": {"password": "…"}}` | required | `204`: the account and everything in the export are gone; `422` `{"errors": {"password": ["can't be blank"]}}` without a password, `403` `{"errors": {"password": ["is invalid"]}}` with a wrong one |

The export has exactly these keys, each list complete and oldest first:

| Key | Content |
|---|---|
| `user` | `{"username", "email", "bio", "image"}` |
| `articles` | `{"slug", "title", "description", "body", "tagList", "createdAt", "updatedAt"}` |
| `comments` | `{"id", "article", "body", "createdAt", "updatedAt"}`, `article` being the slug |
| `favorites` | the slugs of the articles the user favorited |
| `bookmarks` | `{"slug", "createdAt"}` |
| `following` | the usernames the user follows |
| `blocks` | `{"username", "createdAt"}` |
| `notifications` | `{"type", "createdAt", "read", "actor", "article"}`, `actor` being a username and `article` a slug or `null` |

- The export shows what the user has, including what a block hides from them.
- Deleting leaves nothing of the user behind: not only what the export lists,
  but also their followers' follows, the blocks others put on them, the
  notifications they caused, and, with their articles, the comments, favorites,
  bookmarks and notifications of everyone on them. Other people's data is
  otherwise untouched.
- A token of a deleted account no longer signs anyone in: a request that
  requires a user answers `401`, and one that does not answers as if signed
  out. The username and the email can be registered again, and the new account
  starts empty.

## Frontend

- `/settings` has a link `[data-testid="export-data"]` that downloads the
  answer of the export as `conduit-export.json`.
- `/settings` has an input `[data-testid="delete-password"]` and a button
  `[data-testid="delete-account"]`. With the right password, the account is
  deleted, and the user is signed out and sent to `/`. With a wrong one, the
  page stays, with `password is invalid` in `.error-messages`.
