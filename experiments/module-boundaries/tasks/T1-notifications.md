# Notifications

People miss what happens around their articles. Tell a user when someone
follows them, favorites one of their articles, or comments on one.

## API

| Request | Auth | Answer |
|---|---|---|
| `GET /api/user/notifications?limit=&offset=` | required | `200` `{"notifications": [...], "notificationsCount": n, "unreadCount": n}`, newest first, default `limit` 20, `offset` 0 |
| `POST /api/user/notifications/{id}/read` | required | `200` `{"notification": {...}}`, also when it was already read; `404` when the user has no such notification |
| `POST /api/user/notifications/read` | required | `200` `{"unreadCount": 0}`: marks them all as read |

A notification is:

```json
{
  "id": "…",
  "type": "follow | favorite | comment",
  "createdAt": "2026-01-31T12:00:00.000Z",
  "read": false,
  "actor": { "username": "…", "bio": null, "image": null, "following": false },
  "article": { "slug": "…", "title": "…" }
}
```

- `actor` is the profile of the person who acted, as it is today, seen by the
  user who reads the notification. `article` is `null` for a follow.
- `notificationsCount` counts all the user's notifications, `unreadCount` the
  unread ones, whatever `limit` and `offset` are.
- Nobody is notified of what they do themselves.
- Following or favoriting twice makes one notification. Unfollowing or
  unfavoriting removes it; following or favoriting again makes a new, unread
  one. Each comment makes one.
- A deleted comment takes its notification with it, and a deleted article all
  of those about it.
- Without a token: `401`. Errors use the RealWorld error body. The objects of
  the existing API do not change.

## Frontend

- The navbar of a signed-in user has a `.nav-link` `Notifications` to
  `/notifications`, `[data-testid="notifications-link"]`. When there are unread
  notifications it contains `[data-testid="unread-count"]`, whose text is their
  number; when there are none, that element is absent.
- `/notifications` lists them, newest first, 20 to a page, as
  `[data-testid="notification"]` items with a `data-read` attribute, `true` or
  `false`, and one of these texts: `<username> followed you`,
  `<username> favorited <title>`, `<username> commented on <title>`. The
  username links to the profile, the title to the article.
- An unread item has a button `[data-testid="mark-read"]`. A button
  `[data-testid="mark-all-read"]` marks them all, and shows only when one is
  unread.
- With no notification, the page shows `[data-testid="notifications-empty"]`
  with the text `No notifications yet.` Signed out, it redirects to `/login`.
