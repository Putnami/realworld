# Setup: an author, a fan and one article
POST {{host}}/api/users
{"user": {"username": "nt_{{uid}}", "email": "nt_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
author: jsonpath "$.user.token"

POST {{host}}/api/users
{"user": {"username": "nt2_{{uid}}", "email": "nt2_{{uid}}@test.com", "password": "password123"}}
HTTP 201
[Captures]
fan: jsonpath "$.user.token"

POST {{host}}/api/articles
Authorization: Token {{author}}
{"article": {"title": "Notified {{uid}}", "description": "d", "body": "b", "tagList": []}}
HTTP 201
[Captures]
slug: jsonpath "$.article.slug"

# Auth required
GET {{host}}/api/user/notifications
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

POST {{host}}/api/user/notifications/read
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

POST {{host}}/api/user/notifications/any/read
HTTP 401
[Asserts]
jsonpath "$.errors.token[0]" == "is missing"

# Empty list
GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.*" count == 3
jsonpath "$.notifications" count == 0
jsonpath "$.notificationsCount" == 0
jsonpath "$.unreadCount" == 0

# Follow twice, favorite twice, comment
POST {{host}}/api/profiles/nt_{{uid}}/follow
Authorization: Token {{fan}}
HTTP 200

POST {{host}}/api/profiles/nt_{{uid}}/follow
Authorization: Token {{fan}}
HTTP 200

POST {{host}}/api/articles/{{slug}}/favorite
Authorization: Token {{fan}}
HTTP 200

POST {{host}}/api/articles/{{slug}}/favorite
Authorization: Token {{fan}}
HTTP 200

POST {{host}}/api/articles/{{slug}}/comments
Authorization: Token {{fan}}
{"comment": {"body": "Nice"}}
HTTP 201
[Captures]
comment_id: jsonpath "$.comment.id"

# The author's own actions notify nobody
POST {{host}}/api/articles/{{slug}}/favorite
Authorization: Token {{author}}
HTTP 200

POST {{host}}/api/articles/{{slug}}/comments
Authorization: Token {{author}}
{"comment": {"body": "Thanks"}}
HTTP 201

# Newest first
GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Captures]
comment_notification: jsonpath "$.notifications[0].id"
[Asserts]
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 3
jsonpath "$.notifications" count == 3
jsonpath "$.notifications[0].*" count == 6
jsonpath "$.notifications[0].id" isString
jsonpath "$.notifications[0].type" == "comment"
jsonpath "$.notifications[0].createdAt" matches "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$"
jsonpath "$.notifications[0].read" == false
jsonpath "$.notifications[0].actor.*" count == 4
jsonpath "$.notifications[0].actor.username" == "nt2_{{uid}}"
jsonpath "$.notifications[0].actor.bio" == null
jsonpath "$.notifications[0].actor.image" == null
jsonpath "$.notifications[0].actor.following" == false
jsonpath "$.notifications[0].article.*" count == 2
jsonpath "$.notifications[0].article.slug" == "{{slug}}"
jsonpath "$.notifications[0].article.title" == "Notified {{uid}}"
jsonpath "$.notifications[1].type" == "favorite"
jsonpath "$.notifications[2].type" == "follow"
jsonpath "$.notifications[2].article" == null

# Pagination
GET {{host}}/api/user/notifications?limit=1&offset=1
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notifications" count == 1
jsonpath "$.notifications[0].type" == "favorite"
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 3

GET {{host}}/api/user/notifications?limit=abc
Authorization: Token {{author}}
HTTP 400
[Asserts]
jsonpath "$.errors.limit" count == 1

# Read one, twice
POST {{host}}/api/user/notifications/{{comment_notification}}/read
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notification.id" == "{{comment_notification}}"
jsonpath "$.notification.read" == true
jsonpath "$.notification.article.slug" == "{{slug}}"

POST {{host}}/api/user/notifications/{{comment_notification}}/read
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notification.read" == true

GET {{host}}/api/user/notifications?limit=1
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 2

# Not the user's, unknown, malformed
POST {{host}}/api/user/notifications/{{comment_notification}}/read
Authorization: Token {{fan}}
HTTP 404
[Asserts]
jsonpath "$.errors.notification[0]" == "not found"

POST {{host}}/api/user/notifications/00000000-0000-4000-8000-000000000000/read
Authorization: Token {{author}}
HTTP 404

POST {{host}}/api/user/notifications/nope/read
Authorization: Token {{author}}
HTTP 404

# Read them all
POST {{host}}/api/user/notifications/read
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.unreadCount" == 0

# Unfavorite removes, favorite again makes a new unread one
DELETE {{host}}/api/articles/{{slug}}/favorite
Authorization: Token {{fan}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 2
jsonpath "$.unreadCount" == 0

POST {{host}}/api/articles/{{slug}}/favorite
Authorization: Token {{fan}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 3
jsonpath "$.unreadCount" == 1
jsonpath "$.notifications[0].type" == "favorite"

# A deleted comment takes its notification, a deleted article the others about it
DELETE {{host}}/api/articles/{{slug}}/comments/{{comment_id}}
Authorization: Token {{fan}}
HTTP 204

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 2

DELETE {{host}}/api/articles/{{slug}}
Authorization: Token {{author}}
HTTP 204

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 1
jsonpath "$.notifications[0].type" == "follow"

# Unfollow removes the last one
DELETE {{host}}/api/profiles/nt_{{uid}}/follow
Authorization: Token {{fan}}
HTTP 200

GET {{host}}/api/user/notifications
Authorization: Token {{author}}
HTTP 200
[Asserts]
jsonpath "$.notificationsCount" == 0
